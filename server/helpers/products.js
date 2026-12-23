// admin "Hide" করলে product দোকানে দেখায় না (খোঁজা, তালিকা, menu, related সব জায়গা থেকে বাদ),
// কিন্তু মুছে যায় না: পুরোনো অর্ডার, review আর admin panel-এ আগের মতো থাকে
const SHOP_VISIBLE = { isHidden: { $ne: true } };

// cart-এ আগে থেকে থাকা লুকানো product: stock 0 দেখায়, তাই কেনা যায় না
const shopStock = (product) =>
  product?.isHidden ? 0 : Number(product?.totalStock) || 0;

const HIDDEN_MESSAGE = "This product is not available right now.";

module.exports = { SHOP_VISIBLE, shopStock, HIDDEN_MESSAGE };
