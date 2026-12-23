const mongoose = require("mongoose");
const Cart = require("../../models/Cart");
const Product = require("../../models/Product");
const { shopStock, HIDDEN_MESSAGE } = require("../../helpers/products");

// user-এর cart আনে, না থাকলে এক ধাপে বানায় (একসাথে দুটো request এলেও দুটো cart হয় না)
const getOrCreateCart = async (userId) => {
  const upsert = () =>
    Cart.findOneAndUpdate(
      { userId },
      { $setOnInsert: { userId, items: [] } },
      { upsert: true, new: true },
    );
  try {
    return await upsert();
  } catch (error) {
    // দুটো request একসাথে বানাতে গেলে একটা "duplicate" error পায়; ততক্ষণে cart তৈরি, আবার আনলেই হয়
    if (error?.code === 11000) return upsert();
    throw error;
  }
};

const addToCart = async (req, res) => {
  try {
    const { userId, productId, quantity } = req.body;

    if (!userId || !productId || quantity <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid data provided",
      });
    }

    const product = await Product.findById(productId);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }
    if (product.isHidden) {
      return res.status(400).json({ success: false, message: HIDDEN_MESSAGE });
    }

    await getOrCreateCart(userId);

    // database-এ এক ধাপে যোগ করে (একসাথে কয়েকবার চাপলেও একই product একাধিক লাইনে আসে না):
    // আগে থাকলে পরিমাণ বাড়ায়, না থাকলে নতুন লাইন যোগ করে
    const increase = () =>
      Cart.updateOne(
        { userId, "items.productId": productId },
        { $inc: { "items.$.quantity": quantity } },
      );
    let result = await increase();
    if (result.matchedCount === 0) {
      result = await Cart.updateOne(
        { userId, "items.productId": { $ne: productId } },
        { $push: { items: { productId, quantity } } },
      );
      // ঠিক এই মুহূর্তে অন্য request লাইনটা যোগ করে ফেললে, পরিমাণ বাড়ায়
      if (result.matchedCount === 0) await increase();
    }

    const cart = await Cart.findOne({ userId });

    res.status(200).json({
      success: true,
      data: cart,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

const fetchCartItems = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required.",
      });
    }

    const cart = await Cart.findOne({ userId }).populate({
      path: "items.productId",
      select: "images title price salePrice totalStock isHidden",
    });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Cart not found",
      });
    }

    const validItems = cart.items.filter(
      (productItem) => productItem.productId,
    );

    if (validItems.length < cart.items.length) {
      cart.items = validItems;
      await cart.save();
    }

    const populateCartItems = validItems.map((item) => ({
      productId: item.productId._id,
      image: item.productId.images[0],
      title: item.productId.title,
      price: item.productId.price,
      salePrice: item.productId.salePrice,
      totalStock: shopStock(item.productId),
      quantity: item.quantity,
    }));

    res.status(200).json({
      success: true,
      data: {
        ...cart._doc,
        items: populateCartItems,
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

const updateCartItemQuantity = async (req, res) => {
  try {
    const { userId, productId, quantity } = req.body;

    if (!userId || !productId || quantity <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid data provided",
      });
    }

    const cart = await Cart.findOne({ userId });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Cart not found",
      });
    }

    const findCurrentProductIndex = cart.items.findIndex(
      (item) => item.productId.toString() === productId,
    );

    if (findCurrentProductIndex === -1) {
      return res.status(404).json({
        success: false,
        message: "This item is no longer in your cart.",
      });
    }

    cart.items[findCurrentProductIndex].quantity = quantity;

    await cart.save();

    await cart.populate({
      path: "items.productId",
      select: "images title price salePrice totalStock isHidden",
    });

    const populateCartItems = cart.items.map((item) => ({
      productId: item.productId ? item.productId._id : null,
      image: item.productId ? item.productId.images[0] : null,
      title: item.productId ? item.productId.title : "Product not found",
      price: item.productId ? item.productId.price : null,
      salePrice: item.productId ? item.productId.salePrice : null,
      totalStock: item.productId ? shopStock(item.productId) : 0,
      quantity: item.quantity,
    }));

    res.status(200).json({
      success: true,
      data: {
        ...cart._doc,
        items: populateCartItems,
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// const deleteCartItem = async (req, res) => {
//   try {
//     const { userId, productId } = req.params;

//     if (!userId || !productId) {
//       return res.status(400).json({
//         success: false,
//         message: "Invalid data provided",
//       });
//     }

//     const cart = await Cart.findOne({ userId }).populate({
//       path: "items.productId",
//       select: "images title price salePrice",
//     });

//     if (!cart) {
//       return res.status(404).json({
//         success: false,
//         message: "Cart not found",
//       });
//     }

//     cart.items = cart.items.filter(
//       (item) => item.productId._id.toString() !== productId
//     );

//     await cart.save();

//     await cart.populate({
//       path: "items.productId",
//       select: "image title price salePrice",
//     });

//     const populateCartItems = cart.items.map((item) => ({
//       productId: item.productId ? item.productId._id : null,
//       image: item.productId ? item.productId.images[0] : null,
//       title: item.productId ? item.productId.title : "Product not found",
//       price: item.productId ? item.productId.price : null,
//       salePrice: item.productId ? item.productId.salePrice : null,
//       quantity: item.quantity,
//     }));

//     res.status(200).json({
//       success: true,
//       data: {
//         ...cart._doc,
//         items: populateCartItems,
//       },
//     });
//   } catch (error) {
//     console.log(error);
//     res.status(500).json({
//       success: false,
//       message: "Something went wrong. Please try again.",
//     });
//   }
// };

const deleteCartItem = async (req, res) => {
  try {
    const { userId, productId } = req.params;

    if (!userId || !productId) {
      return res.status(400).json({
        success: false,
        message: "Invalid data provided",
      });
    }

    const cart = await Cart.findOne({ userId });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Cart not found",
      });
    }

    cart.items = cart.items.filter(
      (item) => item.productId.toString() !== productId,
    );

    await cart.save();

    // save এর পরে fresh করে find + populate করুন
    const updatedCart = await Cart.findOne({ userId }).populate({
      path: "items.productId",
      select: "images title price salePrice totalStock isHidden",
    });

    const populateCartItems = updatedCart.items.map((item) => ({
      productId: item.productId ? item.productId._id : null,
      image: item.productId ? item.productId.images[0] : null,
      title: item.productId ? item.productId.title : "Product not found",
      price: item.productId ? item.productId.price : null,
      salePrice: item.productId ? item.productId.salePrice : null,
      totalStock: item.productId ? shopStock(item.productId) : 0,
      quantity: item.quantity,
    }));

    res.status(200).json({
      success: true,
      data: {
        ...updatedCart._doc,
        items: populateCartItems,
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// ---- login ছাড়া cart (browser-এ জমা) ----
// browser শুধু productId আর পরিমাণ রাখে; দাম, ছবি, stock সবসময় এখান থেকে টাটকা আসে

const MAX_GUEST_ITEMS = 50;
const MAX_ITEM_QUANTITY = 99;

// browser-এর পাঠানো তালিকা পরিষ্কার করে: ভুল id বাদ, একই জিনিস দুবার থাকলে যোগ, পরিমাণ ১-৯৯
const cleanGuestItems = (items) => {
  if (!Array.isArray(items)) return [];
  const merged = new Map();
  for (const item of items.slice(0, MAX_GUEST_ITEMS)) {
    const productId = String(item?.productId || "");
    const quantity = Math.floor(Number(item?.quantity));
    if (!mongoose.isValidObjectId(productId) || !(quantity > 0)) continue;
    merged.set(
      productId,
      Math.min((merged.get(productId) || 0) + quantity, MAX_ITEM_QUANTITY),
    );
  }
  return [...merged].map(([productId, quantity]) => ({ productId, quantity }));
};

const productsById = async (ids) => {
  const products = await Product.find({ _id: { $in: ids } })
    .select("images title price salePrice totalStock isHidden")
    .lean();
  return new Map(products.map((p) => [String(p._id), p]));
};

const toCartItem = (product, quantity) => ({
  productId: product._id,
  image: product.images?.[0],
  title: product.title,
  price: product.price,
  salePrice: product.salePrice,
  totalStock: shopStock(product),
  quantity,
});

// login ছাড়া cart দেখানো: মুছে যাওয়া product বাদ দিয়ে, cart page যে আকারে চায় সেভাবে
const previewCart = async (req, res) => {
  try {
    const items = cleanGuestItems(req.body?.items);
    const products = await productsById(items.map((i) => i.productId));
    res.status(200).json({
      success: true,
      data: {
        items: items
          .filter((i) => products.has(i.productId))
          .map((i) => toCartItem(products.get(i.productId), i.quantity)),
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// login-এর পরে browser-এর cart account-এর cart-এ মেশানো।
// একই জিনিস দুই জায়গায় থাকলে পরিমাণ যোগ হয়, তবে stock-এর বেশি না (আগে যা ছিল তার কম-ও না)
const mergeCart = async (req, res) => {
  try {
    const { userId } = req.body;
    const items = cleanGuestItems(req.body?.items);
    const products = await productsById(items.map((i) => i.productId));
    const cart = await getOrCreateCart(userId);

    for (const { productId, quantity } of items) {
      const product = products.get(productId);
      if (!product) continue;
      const stock = shopStock(product);
      const line = cart.items.find((i) => String(i.productId) === productId);
      if (line) {
        line.quantity = Math.max(
          line.quantity,
          Math.min(line.quantity + quantity, stock),
        );
      } else {
        cart.items.push({
          productId,
          quantity: stock > 0 ? Math.min(quantity, stock) : quantity,
        });
      }
    }
    await cart.save();

    const current = await productsById(cart.items.map((i) => i.productId));
    res.status(200).json({
      success: true,
      data: {
        ...cart.toObject(),
        items: cart.items
          .filter((i) => current.has(String(i.productId)))
          .map((i) => toCartItem(current.get(String(i.productId)), i.quantity)),
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

module.exports = {
  previewCart,
  mergeCart,
  addToCart,
  fetchCartItems,
  updateCartItemQuantity,
  deleteCartItem,
};
