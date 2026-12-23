export const registerFormControls = [
  {
    name: "fullName",
    label: "Full Name",
    placeholder: "Enter your full name",
    componentType: "input",
    type: "text",
    autoComplete: "name",
  },
  {
    name: "email",
    label: "Email",
    placeholder: "Enter your email",
    componentType: "input",
    type: "email",
    autoComplete: "email",
  },
  {
    name: "password",
    label: "Password",
    placeholder: "Enter your password",
    componentType: "input",
    type: "password",
    // browser নতুন শক্ত password সাজেস্ট করে আর save করতে চায়
    autoComplete: "new-password",
  },
];

export const loginFormControls = [
  {
    name: "email",
    label: "Email",
    placeholder: "Enter your email",
    componentType: "input",
    type: "email",
    autoComplete: "email",
  },
  {
    name: "password",
    label: "Password",
    placeholder: "Enter your password",
    componentType: "input",
    type: "password",
    autoComplete: "current-password",
  },
];

export const addProductFormElements = [
  {
    section: "Basic info",
    label: "Title",
    name: "title",
    componentType: "input",
    type: "text",
    placeholder: "Enter product title",
  },
  {
    section: "Basic info",
    label: "Description",
    name: "description",
    componentType: "textarea",
    placeholder: "Enter product description",
  },
  {
    // তালিকা Categories page থেকে আসে (admin products page বসিয়ে দেয়)
    section: "Basic info",
    label: "Category",
    name: "category",
    componentType: "select",
    options: [],
    placeholder: "Select product category",
  },
  {
    // লেখার সময় আগে ব্যবহার করা brand-গুলো suggestion হিসেবে আসে (admin products page যোগ করে)
    section: "Basic info",
    label: "Brand",
    name: "brand",
    componentType: "input",
    type: "text",
    placeholder: "e.g. HP, ASUS, Canon",
  },
  {
    section: "Price & stock",
    label: "Price",
    name: "price",
    componentType: "input",
    type: "number",
    placeholder: "Enter product price",
  },
  {
    section: "Price & stock",
    label: "Sale Price",
    name: "salePrice",
    componentType: "input",
    type: "number",
    placeholder: "Enter sale price (optional)",
  },
  {
    section: "Price & stock",
    label: "Total Stock",
    name: "totalStock",
    componentType: "input",
    type: "number",
    placeholder: "Enter total stock",
  },
  {
    // দামের নিচে হুবহু এটাই দেখায়; ফাঁকা রাখলে Specifications থেকে নিজে থেকে বেছে নেয়
    section: "Details",
    label: "Quick Overview (optional)",
    name: "quickOverview",
    componentType: "textarea",
    placeholder:
      "Shown under the price, one per line, e.g.\nRAM: 8GB LPDDR5-5500\nStorage: 512GB PCIe NVMe SSD\nLeave empty to pick from Specifications",
  },
  {
    // প্রতি লাইনে "নাম: মান"; product page-এর Specifications টেবিলে দেখায়
    section: "Details",
    label: "Specifications (optional)",
    name: "specifications",
    componentType: "textarea",
    placeholder:
      "One per line, e.g.\nProcessor: Intel Core i5-1235U\nRAM: 8GB DDR4\nStorage: 512GB SSD",
  },
  {
    section: "Visibility",
    label: "Featured Product",
    name: "featured",
    componentType: "select",
    options: [
      { id: "true", label: "Yes" },
      { id: "false", label: "No" },
    ],
    placeholder: "Is this a featured product?",
  },
  {
    // "No" হলে দোকানে দেখায় না, কিন্তু মুছে যায় না
    section: "Visibility",
    label: "Show in shop",
    name: "showInShop",
    componentType: "select",
    options: [
      { id: "yes", label: "Yes" },
      { id: "no", label: "No (hidden)" },
    ],
    placeholder: "Show this product in the shop?",
  },
];

export const shoppingViewHeaderMenuItems = [
  {
    id: "home",
    label: "Home",
    path: "/shop/home",
  },
  {
    id: "products",
    label: "Products",
    path: "/shop/listing",
  },
  {
    id: "laptop",
    label: "Laptop",
    path: "/shop/listing",
  },
  {
    id: "monitor",
    label: "Monitor",
    path: "/shop/listing",
  },
  {
    id: "phone",
    label: "Phone",
    path: "/shop/listing",
  },
  {
    id: "camera",
    label: "Camera",
    path: "/shop/listing",
  },
  {
    id: "headphone",
    label: "Headphone",
    path: "/shop/listing",
  },
];

export const filterOptions = {
  category: [
    {
      id: "laptop",
      label: "Laptop",
    },
    {
      id: "monitor",
      label: "Monitor",
    },
    {
      id: "phone",
      label: "Phone",
    },
    {
      id: "camera",
      label: "Camera",
    },
    {
      id: "headphone",
      label: "Headphone",
    },
  ],
};

export const sortOptions = [
  { id: "newest", label: "New Arrivals" },
  { id: "price-lowtohigh", label: "Price: Low to High" },
  { id: "price-hightolow", label: "Price: High to Low" },
];

// listing page প্রথমে নতুন product আগে দেখায়
export const DEFAULT_SORT = "newest";

// দামের filter-এর সীমা (server থেকে আসল সর্বোচ্চ দাম না আসা পর্যন্ত এটা)
export const PRICE_BOUNDS = [0, 200000];

// rating filter: গড় rating এর সমান বা বেশি (শুধু 3★ ও তার উপরে)
export const ratingOptions = [4, 3];

// stock-এর filter (শিরোনাম ছাড়া checkbox)
export const availabilityOptions = [
  { id: "in-stock", label: "Exclude Out of Stock" },
];

export const addressFormControls = [
  {
    label: "Address",
    name: "address",
    componentType: "input",
    type: "text",
    placeholder: "Enter your address",
  },
  {
    label: "City",
    name: "city",
    componentType: "input",
    type: "text",
    placeholder: "Enter your city",
  },
  {
    label: "Postal Code",
    name: "postalCode",
    componentType: "input",
    type: "text",
    placeholder: "Enter your postal code",
  },
  {
    label: "Phone",
    name: "phone",
    componentType: "input",
    type: "text",
    placeholder: "Enter your phone",
  },
];

export const profileFormControls = [
  {
    label: "Name",
    name: "name",
    componentType: "text",
    type: "text",
  },
  {
    label: "Email",
    name: "email",
    componentType: "input",
    type: "email",
  },
];

export const updatePasswordFormControls = [
  {
    label: "Old Password",
    name: "oldPassword",
    componentType: "input",
    type: "password",
    placeholder: "Enter Old Password",
  },
  {
    label: "New Password",
    name: "newPassword",
    componentType: "input",
    type: "password",
    placeholder: "Enter New Password",
  },
  {
    label: "Confirm Password",
    name: "confirmPassword",
    componentType: "input",
    type: "password",
    placeholder: "Enter Confirm Password",
  },
];
