/**
 * Where the product catalogue lives. Products, sizes, prices, stock and photos are managed in the
 * E-Footwear POS and read by the website through database views, so the website's own product
 * editing (admin add/edit/delete/hide, CSV import, photo upload) is switched off. The code is kept:
 * set this to false only if the website manages its own catalogue again.
 */
export const PRODUCTS_MANAGED_IN_POS = true;

export const POS_NAME = "E-Footwear";

export const POS_MANAGED_MESSAGE = `Products are managed in ${POS_NAME}. Add or change them there and they appear on the website within a minute.`;
