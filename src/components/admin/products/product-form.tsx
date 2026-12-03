"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ExternalLink, ImagePlus, Link2, Loader2, Plus, Trash2, Upload, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { isAllowedImageUrl, IMAGE_URL_HINT } from "@/lib/images";
import { GENDERS, makeSku, productSchema, slugify } from "@/lib/validation/product";
import { cn } from "@/lib/utils";
import { deleteProducts, saveProduct, uploadProductImage } from "@/server/actions/products";
import type { AdminProduct } from "@/server/queries/admin-products";

type Values = z.input<typeof productSchema>;
type Output = z.output<typeof productSchema>;

const GENDER_LABEL: Record<(typeof GENDERS)[number], string> = {
  women: "Women",
  men: "Men",
  kids: "Kids",
  unisex: "Unisex",
};

const blank: Values = {
  name: "",
  slug: "",
  brand: "Orvi",
  categoryId: null,
  gender: "women",
  description: "",
  details: [],
  price: "" as unknown as number,
  compareAtPrice: null,
  isActive: true,
  featured: false,
  isNew: true,
  images: [],
  variants: [],
};

const card = "rounded-2xl bg-card p-5 shadow-soft ring-1 ring-border sm:p-6";
const sectionTitle = "mb-4 text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase";

export function ProductForm({
  product,
  categories,
}: {
  product: AdminProduct | null;
  categories: { id: string; name: string }[];
}) {
  const uid = useId();
  const router = useRouter();
  const form = useForm<Values, unknown, Output>({
    resolver: zodResolver(productSchema),
    mode: "onTouched",
    defaultValues: product ? { ...product, compareAtPrice: product.compareAtPrice ?? null } : blank,
  });
  const { register, control, handleSubmit, formState, setValue, getValues } = form;
  const { errors, isSubmitting, isDirty } = formState;
  const images = useFieldArray({ control, name: "images" });
  const variants = useFieldArray({ control, name: "variants" });
  const name = useWatch({ control, name: "name" });
  const slug = useWatch({ control, name: "slug" });
  const watchedVariants = useWatch({ control, name: "variants" });
  const [slugTouched, setSlugTouched] = useState(!!product);
  const [deleting, setDeleting] = useState(false);
  const [pendingDelete, startDelete] = useTransition();

  // The server validates again, so it gets the raw form values (not the client-parsed ones).
  const onSubmit = handleSubmit(async () => {
    const r = await saveProduct({ ...getValues(), id: product?.id });
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    toast.success(r.data.created ? "Product created." : "Changes saved.");
    if (r.data.created) {
      // The "new" page can stay mounted (hidden) after navigating; start it fresh next time.
      form.reset(blank);
      setSlugTouched(false);
      router.push(`/admin/products/${r.data.id}`);
    } else {
      form.reset(getValues());
      router.refresh();
    }
  });

  const err = (msg?: string) => (msg ? <p className="mt-1.5 text-xs text-sale">{msg}</p> : null);
  const effectiveSlug = slug || slugify(name ?? "");
  const totalStock = (watchedVariants ?? []).reduce((n, v) => n + (Number(v?.stock) || 0), 0);

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 pb-24 lg:grid-cols-[1fr_20rem]">
      <div className="grid content-start gap-6">
        {/* Basics */}
        <section className={card}>
          <h2 className={sectionTitle}>Details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor={`${uid}-name`}>Name</Label>
              <Input
                id={`${uid}-name`}
                {...register("name", {
                  onChange: (e) => {
                    if (!slugTouched) setValue("slug", slugify(e.target.value));
                  },
                })}
                aria-invalid={!!errors.name}
                className="mt-2"
                placeholder="e.g. Aurelia Leather Sneaker"
              />
              {err(errors.name?.message)}
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor={`${uid}-slug`}>Link</Label>
              <div className="mt-2 flex items-center rounded-md border bg-background pl-3 text-sm focus-within:ring-2 focus-within:ring-ring/50">
                <span className="text-muted-foreground">/product/</span>
                <input
                  id={`${uid}-slug`}
                  {...register("slug", { onChange: () => setSlugTouched(true) })}
                  aria-invalid={!!errors.slug}
                  className="h-9 min-w-0 flex-1 bg-transparent pr-3 outline-none"
                />
              </div>
              {err(errors.slug?.message)}
            </div>
            <div>
              <Label htmlFor={`${uid}-brand`}>Brand</Label>
              <Input id={`${uid}-brand`} {...register("brand")} aria-invalid={!!errors.brand} className="mt-2" />
              {err(errors.brand?.message)}
            </div>
            <div>
              <Label htmlFor={`${uid}-category`}>Category</Label>
              <Controller
                control={control}
                name="categoryId"
                render={({ field: f }) => (
                  <Select value={f.value ?? "none"} onValueChange={(v) => f.onChange(v === "none" ? null : v)}>
                    <SelectTrigger id={`${uid}-category`} className="mt-2 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No category</SelectItem>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div>
              <Label htmlFor={`${uid}-gender`}>For</Label>
              <Controller
                control={control}
                name="gender"
                render={({ field: f }) => (
                  <Select value={f.value} onValueChange={f.onChange}>
                    <SelectTrigger id={`${uid}-gender`} className="mt-2 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {GENDERS.map((g) => (
                        <SelectItem key={g} value={g}>
                          {GENDER_LABEL[g]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor={`${uid}-description`}>Description</Label>
              <Textarea id={`${uid}-description`} rows={4} {...register("description")} className="mt-2" />
              {err(errors.description?.message)}
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor={`${uid}-details`}>
                Key details <span className="font-normal text-muted-foreground">(one per line)</span>
              </Label>
              <Controller
                control={control}
                name="details"
                render={({ field: f }) => (
                  <Textarea
                    id={`${uid}-details`}
                    rows={3}
                    defaultValue={(f.value ?? []).join("\n")}
                    onChange={(e) =>
                      f.onChange(
                        e.target.value
                          .split("\n")
                          .map((s) => s.trim())
                          .filter(Boolean),
                      )
                    }
                    onBlur={f.onBlur}
                    placeholder={"Full-grain leather upper\nCushioned insole"}
                    className="mt-2"
                  />
                )}
              />
              {err(errors.details?.message ?? errors.details?.[0]?.message)}
            </div>
          </div>
        </section>

        {/* Images */}
        <ImagesSection
          fields={images.fields}
          register={register}
          onAdd={(url) => images.append({ url, alt: "" })}
          onRemove={images.remove}
          onMove={images.move}
          error={errors.images?.message ?? errors.images?.find?.((e) => e)?.url?.message}
        />

        {/* Variants */}
        <section className={card}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className={cn(sectionTitle, "mb-0")}>Sizes, colours &amp; stock</h2>
            <span className="text-sm text-muted-foreground">
              {variants.fields.length} variants · {totalStock} in stock
            </span>
          </div>
          <QuickAdd
            onAdd={(rows) => {
              const have = new Set((getValues("variants") ?? []).map((v) => `${v.size}|${v.color}`.toLowerCase()));
              const fresh = rows.filter((r) => !have.has(`${r.size}|${r.color}`.toLowerCase()));
              variants.append(fresh);
              if (fresh.length < rows.length) toast.info(`${rows.length - fresh.length} already listed, skipped.`);
            }}
          />
          {variants.fields.length > 0 && (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[40rem] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="pb-2 font-medium">Size</th>
                    <th className="pb-2 font-medium">Colour</th>
                    <th className="pb-2 font-medium">Swatch</th>
                    <th className="pb-2 font-medium">SKU</th>
                    <th className="pb-2 font-medium">Stock</th>
                    <th className="pb-2 font-medium">Live</th>
                    <th className="pb-2">
                      <span className="sr-only">Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {variants.fields.map((f, i) => {
                    const e = errors.variants?.[i];
                    const v = watchedVariants?.[i];
                    return (
                      <tr key={f.id} className="align-top">
                        <td className="py-1 pr-2">
                          <Input
                            {...register(`variants.${i}.size`)}
                            aria-label="Size"
                            aria-invalid={!!e?.size}
                            className="h-9 w-20"
                          />
                          {err(e?.size?.message)}
                        </td>
                        <td className="py-1 pr-2">
                          <Input
                            {...register(`variants.${i}.color`)}
                            aria-label="Colour"
                            aria-invalid={!!e?.color}
                            className="h-9 w-32"
                          />
                          {err(e?.color?.message)}
                        </td>
                        <td className="py-1 pr-2">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              aria-label="Swatch colour"
                              value={v?.colorHex || "#cccccc"}
                              onChange={(ev) =>
                                setValue(`variants.${i}.colorHex`, ev.target.value, { shouldDirty: true })
                              }
                              className="size-9 cursor-pointer rounded-md border bg-background p-1"
                            />
                            <Input
                              {...register(`variants.${i}.colorHex`)}
                              aria-label="Swatch hex"
                              placeholder="#1F2A44"
                              aria-invalid={!!e?.colorHex}
                              className="h-9 w-24"
                            />
                          </div>
                          {err(e?.colorHex?.message)}
                        </td>
                        <td className="py-1 pr-2">
                          <Input
                            {...register(`variants.${i}.sku`)}
                            aria-label="SKU"
                            aria-invalid={!!e?.sku}
                            placeholder={makeSku(effectiveSlug, v?.color ?? "", v?.size ?? "") || "Auto"}
                            className="h-9 w-48 uppercase placeholder:normal-case"
                          />
                          {err(e?.sku?.message)}
                        </td>
                        <td className="py-1 pr-2">
                          <Input
                            {...register(`variants.${i}.stock`)}
                            type="number"
                            min={0}
                            inputMode="numeric"
                            aria-label="Stock"
                            aria-invalid={!!e?.stock}
                            className="h-9 w-20"
                          />
                          {err(e?.stock?.message)}
                        </td>
                        <td className="py-1 pt-3 pr-2">
                          <Controller
                            control={control}
                            name={`variants.${i}.isActive`}
                            render={({ field: c }) => (
                              <Checkbox
                                aria-label="Variant is live"
                                checked={c.value !== false}
                                onCheckedChange={(x) => c.onChange(x === true)}
                              />
                            )}
                          />
                        </td>
                        <td className="py-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Remove variant"
                            onClick={() => variants.remove(i)}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {err(errors.variants?.message ?? errors.variants?.root?.message)}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-3"
            onClick={() => {
              const last = getValues("variants")?.at(-1);
              variants.append({
                size: "",
                color: last?.color ?? "",
                colorHex: last?.colorHex ?? "",
                sku: "",
                stock: 0,
                isActive: true,
              });
            }}
          >
            <Plus className="size-4" aria-hidden /> Add one row
          </Button>
        </section>
      </div>

      {/* Sidebar */}
      <div className="grid content-start gap-6 lg:sticky lg:top-20 lg:self-start">
        <section className={card}>
          <h2 className={sectionTitle}>Price (Rs)</h2>
          <div className="grid gap-4">
            <div>
              <Label htmlFor={`${uid}-price`}>Price</Label>
              <Input
                id={`${uid}-price`}
                type="number"
                min={0}
                inputMode="numeric"
                {...register("price")}
                aria-invalid={!!errors.price}
                className="mt-2"
                placeholder="4999"
              />
              {err(errors.price?.message)}
            </div>
            <div>
              <Label htmlFor={`${uid}-compare`}>
                Was price <span className="font-normal text-muted-foreground">(for sales)</span>
              </Label>
              <Input
                id={`${uid}-compare`}
                type="number"
                min={0}
                inputMode="numeric"
                {...register("compareAtPrice", { setValueAs: (v) => (v === "" || v === null ? null : v) })}
                aria-invalid={!!errors.compareAtPrice}
                className="mt-2"
                placeholder="Leave empty if not on sale"
              />
              {err(errors.compareAtPrice?.message)}
            </div>
          </div>
        </section>

        <section className={card}>
          <h2 className={sectionTitle}>Visibility</h2>
          <div className="grid gap-3 text-sm">
            {(
              [
                ["isActive", "Live on the store", "Hidden products can’t be seen or bought."],
                ["isNew", "New arrival", "Shown in New Arrivals."],
                ["featured", "Best seller", "Shown in Best Sellers on the home page."],
              ] as const
            ).map(([field, label, hint]) => (
              <Controller
                key={field}
                control={control}
                name={field}
                render={({ field: f }) => (
                  <Label className="flex cursor-pointer items-start gap-3 font-normal">
                    <Checkbox className="mt-0.5" checked={!!f.value} onCheckedChange={(c) => f.onChange(c === true)} />
                    <span>
                      <span className="block font-medium">{label}</span>
                      <span className="text-xs text-muted-foreground">{hint}</span>
                    </span>
                  </Label>
                )}
              />
            ))}
          </div>
        </section>

        <div className="grid gap-2">
          <Button type="submit" disabled={isSubmitting} className="h-11 rounded-full">
            {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {product ? "Save changes" : "Create product"}
          </Button>
          {product && (
            <>
              <Button asChild variant="outline" className="h-11 rounded-full">
                <a href={`/product/${product.slug}`} target="_blank" rel="noreferrer">
                  <ExternalLink className="size-4" aria-hidden /> View on store
                </a>
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-11 rounded-full text-sale hover:text-sale"
                onClick={() => setDeleting(true)}
              >
                <Trash2 className="size-4" aria-hidden /> Delete product
              </Button>
            </>
          )}
          <Link href="/admin/products" className="text-center text-sm text-muted-foreground hover:text-foreground">
            {isDirty ? "Cancel" : "Back to products"}
          </Link>
          {Object.keys(errors).length > 0 && (
            <p className="text-center text-xs text-sale" role="alert">
              Please fix the highlighted fields.
            </p>
          )}
        </div>
      </div>

      <Dialog open={deleting} onOpenChange={setDeleting}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{product?.name}”?</DialogTitle>
            <DialogDescription>
              The product, its photos, sizes and stock history are removed. Past orders keep their details. This can’t
              be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={pendingDelete}
              onClick={() =>
                startDelete(async () => {
                  const r = await deleteProducts({ ids: [product!.id] });
                  if (!r.ok) return void toast.error(r.error);
                  toast.success("Product deleted.");
                  router.push("/admin/products");
                })
              }
            >
              {pendingDelete && <Loader2 className="size-4 animate-spin" aria-hidden />} Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}

/** Adds every size × colour combination at once, e.g. sizes "36-41" in Black with 10 each. */
function QuickAdd({
  onAdd,
}: {
  onAdd: (
    rows: { size: string; color: string; colorHex: string; sku: string; stock: number; isActive: boolean }[],
  ) => void;
}) {
  const uid = useId();
  const [sizes, setSizes] = useState("");
  const [color, setColor] = useState("");
  const [hex, setHex] = useState("#1f2a44");
  const [stock, setStock] = useState("0");

  function expand(text: string) {
    return [
      ...new Set(
        text.split(/[,\s]+/).flatMap((part) => {
          const m = /^(\d+)-(\d+)$/.exec(part);
          if (m && Number(m[2]) - Number(m[1]) <= 30 && Number(m[2]) >= Number(m[1])) {
            return Array.from({ length: Number(m[2]) - Number(m[1]) + 1 }, (_, i) => String(Number(m[1]) + i));
          }
          return part ? [part] : [];
        }),
      ),
    ];
  }

  function add() {
    const list = expand(sizes);
    if (!list.length || !color.trim()) return toast.error("Enter sizes and a colour.");
    onAdd(
      list.map((size) => ({
        size,
        color: color.trim(),
        colorHex: hex,
        sku: "",
        stock: Math.max(0, Number(stock) || 0),
        isActive: true,
      })),
    );
    setSizes("");
  }

  return (
    <div className="grid gap-3 rounded-xl bg-muted/50 p-4 sm:grid-cols-[1fr_1fr_auto_6rem_auto] sm:items-end">
      <div>
        <Label htmlFor={`${uid}-sizes`} className="text-xs">
          Sizes
        </Label>
        <Input
          id={`${uid}-sizes`}
          value={sizes}
          onChange={(e) => setSizes(e.target.value)}
          placeholder="36-41 or 38, 39, 40"
          className="mt-1.5 h-9 bg-background"
        />
      </div>
      <div>
        <Label htmlFor={`${uid}-color`} className="text-xs">
          Colour
        </Label>
        <Input
          id={`${uid}-color`}
          value={color}
          onChange={(e) => setColor(e.target.value)}
          placeholder="Black"
          className="mt-1.5 h-9 bg-background"
        />
      </div>
      <div>
        <Label htmlFor={`${uid}-hex`} className="text-xs">
          Swatch
        </Label>
        <input
          id={`${uid}-hex`}
          type="color"
          value={hex}
          onChange={(e) => setHex(e.target.value)}
          className="mt-1.5 block size-9 cursor-pointer rounded-md border bg-background p-1"
        />
      </div>
      <div>
        <Label htmlFor={`${uid}-stock`} className="text-xs">
          Stock each
        </Label>
        <Input
          id={`${uid}-stock`}
          type="number"
          min={0}
          value={stock}
          onChange={(e) => setStock(e.target.value)}
          className="mt-1.5 h-9 bg-background"
        />
      </div>
      <Button type="button" variant="secondary" className="h-9" onClick={add}>
        <Wand2 className="size-4" aria-hidden /> Add sizes
      </Button>
    </div>
  );
}

function ImagesSection({
  fields,
  register,
  onAdd,
  onRemove,
  onMove,
  error,
}: {
  fields: { id: string; url: string }[];
  register: ReturnType<typeof useForm<Values, unknown, Output>>["register"];
  onAdd: (url: string) => void;
  onRemove: (i: number) => void;
  onMove: (from: number, to: number) => void;
  error?: string;
}) {
  const uid = useId();
  const file = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [uploading, startUpload] = useTransition();

  function addUrl() {
    const u = url.trim();
    if (!isAllowedImageUrl(u)) return toast.error(IMAGE_URL_HINT);
    onAdd(u);
    setUrl("");
  }

  function upload(files: FileList) {
    startUpload(async () => {
      for (const f of Array.from(files).slice(0, 10 - fields.length)) {
        const fd = new FormData();
        fd.set("file", f);
        const r = await uploadProductImage(fd);
        if (!r.ok) {
          toast.error(r.error);
          return;
        }
        onAdd(r.data.url);
      }
    });
  }

  return (
    <section className={card}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className={cn(sectionTitle, "mb-0")}>Photos</h2>
        <span className="text-xs text-muted-foreground">First photo is the main one · up to 10</span>
      </div>
      {fields.length > 0 && (
        <ul className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {fields.map((f, i) => (
            <li key={f.id} className="group relative overflow-hidden rounded-xl bg-muted ring-1 ring-border">
              <Image src={f.url} alt="" width={240} height={240} className="aspect-square w-full object-cover" />
              {i === 0 && (
                <span className="absolute top-2 left-2 rounded-full bg-navy px-2 py-0.5 text-[0.65rem] font-semibold text-ivory">
                  Main
                </span>
              )}
              <input type="hidden" {...register(`images.${i}.url`)} />
              <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/60 p-1.5 opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                <span className="flex gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="secondary"
                    className="size-7"
                    disabled={i === 0}
                    onClick={() => onMove(i, i - 1)}
                    aria-label="Move earlier"
                  >
                    <ArrowUp className="size-3.5 -rotate-90" aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="secondary"
                    className="size-7"
                    disabled={i === fields.length - 1}
                    onClick={() => onMove(i, i + 1)}
                    aria-label="Move later"
                  >
                    <ArrowDown className="size-3.5 -rotate-90" aria-hidden />
                  </Button>
                </span>
                <Button
                  type="button"
                  size="icon"
                  variant="destructive"
                  className="size-7"
                  onClick={() => onRemove(i)}
                  aria-label="Remove photo"
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {fields.length === 0 && (
        <div className="mb-4 flex flex-col items-center gap-2 rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          <ImagePlus className="size-6" aria-hidden />
          No photos yet. The store shows a placeholder until you add one.
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <input
          ref={file}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple
          className="sr-only"
          id={`${uid}-file`}
          onChange={(e) => {
            if (e.target.files?.length) upload(e.target.files);
            e.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={uploading || fields.length >= 10}
          onClick={() => file.current?.click()}
        >
          {uploading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Upload className="size-4" aria-hidden />
          )}
          Upload
        </Button>
        <div className="flex min-w-60 flex-1 gap-2">
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addUrl();
              }
            }}
            placeholder="/images/products/name.jpg or https://…"
            aria-label="Image URL"
          />
          <Button type="button" variant="outline" onClick={addUrl} disabled={!url.trim() || fields.length >= 10}>
            <Link2 className="size-4" aria-hidden /> Add
          </Button>
        </div>
      </div>
      {error && <p className="mt-2 text-xs text-sale">{error}</p>}
    </section>
  );
}
