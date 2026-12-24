const Subscriber = require("../../models/Subscriber");
const Promo = require("../../models/Promo");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// home page-এর "Subscribe": email জমা রাখে (আগে থেকে থাকলেও একই উত্তর)
const subscribe = async (req, res) => {
  try {
    const email = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Please enter a valid email address.",
        });
    }
    await Subscriber.updateOne(
      { email },
      { $setOnInsert: { email } },
      { upsert: true },
    );
    const now = new Date();
    const welcomePromo = await Promo.findOne({
      isActive: true,
      type: "percent",
      firstOrderOnly: true,
      $or: [{ startsAt: null }, { startsAt: { $lte: now } }],
      $and: [
        {
          $or: [{ expiresAt: null }, { expiresAt: { $gte: now } }],
        },
      ],
    }).sort({ discount: -1 });
    res.status(200).json({
      success: true,
      message: welcomePromo
        ? `You're subscribed! Your welcome code is ${welcomePromo.code}.`
        : "You're subscribed! We'll email you new arrivals and deals.",
      welcomeCode: welcomePromo?.code || null,
      welcomeDiscount: welcomePromo?.discount || null,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(200).json({
        success: true,
        message: "You're subscribed! We'll email you new arrivals and deals.",
      });
    }
    console.log(error);
    res
      .status(500)
      .json({
        success: false,
        message: "Something went wrong. Please try again.",
      });
  }
};

module.exports = { subscribe };
