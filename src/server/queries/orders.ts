import "server-only";
import { asc, count, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders, orderStatusHistory, storeSettings } from "@/db/schema";
import { verifyOrderAccessToken } from "@/server/order-token";

const detailColumns = {
  internalNotes: false,
  customerId: false,
  couponId: false,
  stockDeducted: false,
} as const;

async function loadOrder(orderNumber: string) {
  return db.query.orders.findFirst({
    where: eq(orders.orderNumber, orderNumber),
    columns: detailColumns,
    with: {
      items: { orderBy: [asc(orderItems.name)] },
      history: {
        columns: { id: true, status: true, note: true, createdAt: true },
        orderBy: [asc(orderStatusHistory.createdAt)],
      },
    },
  });
}

export type CustomerOrder = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;

async function bankDetails() {
  const [row] = await db
    .select({
      name: storeSettings.bankName,
      title: storeSettings.bankAccountTitle,
      account: storeSettings.bankAccountNumber,
      iban: storeSettings.bankIban,
    })
    .from(storeSettings)
    .where(eq(storeSettings.id, 1));
  return row ?? null;
}
export type BankDetails = Awaited<ReturnType<typeof bankDetails>> | null;

/**
 * An order for its customer: with the thank-you page token, or for the signed-in user who placed
 * it. Returns null for anyone else (no hint whether the order exists). Staff-only fields are left out.
 */
export async function getOrderForCustomer(
  orderNumber: string,
  { token, userId }: { token?: string | null; userId?: string | null },
) {
  if (!/^ORV-\d{1,12}$/.test(orderNumber)) return null;
  const order = await loadOrder(orderNumber);
  if (!order) return null;
  const allowed = verifyOrderAccessToken(orderNumber, token) || (!!userId && order.userId === userId);
  if (!allowed) return null;
  const { paymentReceiptUrl, ...rest } = order;
  return {
    order: { ...rest, hasReceipt: !!paymentReceiptUrl },
    bank: order.paymentMethod === "bank_transfer" ? await bankDetails() : null,
  };
}

export const MY_ORDERS_PAGE_SIZE = 10;

/** Signed-in customer's order history, newest first (orders placed while signed in to this account). */
export async function listMyOrders(userId: string, page = 1) {
  const where = eq(orders.userId, userId);
  const [rows, [{ total }]] = await Promise.all([
    db.query.orders.findMany({
      where,
      columns: {
        id: true,
        orderNumber: true,
        status: true,
        paymentMethod: true,
        paymentStatus: true,
        total: true,
        createdAt: true,
      },
      with: { items: { columns: { id: true, image: true, name: true, quantity: true } } },
      orderBy: [desc(orders.createdAt)],
      limit: MY_ORDERS_PAGE_SIZE,
      offset: (page - 1) * MY_ORDERS_PAGE_SIZE,
    }),
    db.select({ total: count() }).from(orders).where(where),
  ]);
  return { rows, total, pages: Math.max(1, Math.ceil(total / MY_ORDERS_PAGE_SIZE)) };
}
