/*
 * The "before" pages in the Store demos section: an ordinary default-template shop of the same kind as each demo.
 * The shops are made up (the frame says "Example"); the products and prices are typical for Pakistan.
 * A product is [picture in public/home/demos/plain, name, price in PKR].
 */
export const PLAIN_STORES = {
  meva: {
    name: "Badam Basket",
    city: "Faisalabad",
    products: [
      ["almond-kaghzi", "Kaghzi Almonds 1 kg", 3200],
      ["cashew", "Roasted Cashews 500 g", 2400],
      ["pistachio", "Salted Pistachios 500 g", 3250],
      ["walnut-kernel", "Walnut Kernels 500 g", 1900],
      ["chilgoza", "Chilgoza 250 g", 3000],
      ["anjeer", "Dried Figs (Anjeer) 500 g", 2100],
      ["khubani", "Hunza Apricots 1 kg", 1800],
      ["raisin-green", "Kishmish 1 kg", 1600],
      ["ajwa", "Ajwa Dates 500 g", 2250],
      ["medjool", "Medjool Dates 500 g", 2000],
      ["munakka", "Black Munakka 1 kg", 1400],
      ["mewa-mix", "Family Mewa Mix 1 kg", 3600],
      ["makhana", "Phool Makhana 250 g", 1500],
      ["shahtoot", "Dried Mulberries 500 g", 1200],
      ["hazelnut", "Hazelnuts 500 g", 3000],
      ["peanut", "Chakwal Peanuts 1 kg", 900],
    ],
  },
  bustaniya: {
    name: "Noor & Thread",
    city: "Lahore",
    products: [
      ["lawn-firoza", "Firoza Printed Lawn Shirt", 3490],
      ["lawn-gulabi", "Gulabi Printed Lawn Shirt", 3490],
      ["lawn-lavender", "Lavender Block Print Shirt", 3890],
      ["lawn-mustard", "Mustard Angrakha Shirt", 4250],
      ["lawn-neela", "Royal Blue Cotton Shirt", 3990],
      ["lawn-pista", "Pista Green Lawn Shirt", 3490],
      ["lawn-zaitoon", "Olive Block Print Shirt", 3890],
      ["lawn-aatishi", "Coral Angrakha Shirt", 4250],
    ],
  },
  holey: {
    name: "Crumb & Co. Bakers",
    city: "Islamabad",
    products: [
      ["glazed", "Classic Glazed Doughnut", 220],
      ["chocolate", "Dark Chocolate Doughnut", 280],
      ["caramel", "Caramel Crunch Doughnut", 320],
      ["cinnamon", "Cinnamon Sugar Doughnut", 240],
      ["brownie", "Brownie Fudge Doughnut", 350],
      ["cookie", "Cookies & Cream Doughnut", 320],
      ["strawberry", "Strawberry Sugar Doughnut", 280],
      ["coconut", "Coconut Cream Doughnut", 300],
    ],
  },
  vitrine: {
    name: "Rawal Outfitters",
    city: "Rawalpindi",
    products: [
      ["green-hoodie", "Forest Green Hoodie", 4990],
      ["cream-sweatshirt", "Cream Sweatshirt", 3990],
      ["navy-blazer", "Navy Wool Blazer", 14500],
      ["black-hoodie", "Black Graphic Hoodie", 5490],
      ["black-tee", "Black Cotton T-Shirt", 1890],
      ["maroon-hoodie", "Maroon Hoodie", 4990],
      ["camel-blazer", "Camel Wool Blazer", 14500],
      ["sage-sweatshirt", "Sage Sweatshirt", 3990],
    ],
  },
};
