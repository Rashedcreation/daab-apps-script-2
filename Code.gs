/**
 * ডাবের ব্যবসা — Google Apps Script Backend (Code.gs)
 * এই স্ক্রিপ্টটি আপনার Google Sheet-এর Extensions > Apps Script-এ পেস্ট করুন।
 */

const CONFIG_SHEET_NAME = 'Price_Settings';
const TIMEZONE = 'Asia/Dhaka';

const DEFAULT_PAYMENT_METHODS = [
  { code: 'cod', name: 'Cash on Delivery', account: 'পণ্য হাতে পেয়ে টাকা পরিশোধ', instructions: 'ডেলিভারির সময় নগদ টাকা দিন' },
  { code: 'bkash', name: 'bKash', account: '[আপনার বিকাশ নাম্বার দিন]', instructions: 'Send Money করে নিচে প্রেরকের নাম্বার ও TrxID দিন' },
  { code: 'nagad', name: 'Nagad', account: '[আপনার নগদ নাম্বার দিন]', instructions: 'Send Money করে নিচে প্রেরকের নাম্বার ও TrxID দিন' },
  { code: 'mcash', name: 'mCash', account: '[আপনার এমক্যাশ নাম্বার দিন]', instructions: 'Send Money করে নিচে প্রেরকের নাম্বার ও TrxID দিন' },
  { code: 'upay', name: 'upay', account: '[আপনার উপায় নাম্বার দিন]', instructions: 'Send Money করে নিচে প্রেরকের নাম্বার ও TrxID দিন' },
  { code: 'tappay', name: 'tappay', account: '[আপনার ট্যাপ পে নাম্বার দিন]', instructions: 'Send Money করে নিচে প্রেরকের নাম্বার ও TrxID দিন' },
  { code: 'rocket', name: 'rocket', account: '[আপনার রকেট নাম্বার দিন]', instructions: 'Send Money করে নিচে প্রেরকের নাম্বার ও TrxID দিন' },
  

  { code: 'bank', name: 'Direct Bank Transfer', account: '[ব্যাংকের নাম, অ্যাকাউন্ট নাম, নাম্বার ও ব্রাঞ্চ দিন]', instructions: 'ট্রান্সফার করে নিচে অ্যাকাউন্ট নাম ও রেফারেন্স/TrxID দিন' }
];

function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('তাজা ডাব — খাঁটি বাগানের ডাব ও হোম ডেলিভারি')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Price_Settings শিট থেকে লাইভ দাম, ডেলিভারি চার্জ, কুপন ও পেমেন্ট মেথড লোড করে
 */
function getConfig() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG_SHEET_NAME);
  if (!sheet) {
    throw new Error('Price_Settings শিটটি পাওয়া যায়নি।');
  }

  const data = sheet.getDataRange().getValues();
  const products = [];
  const deliveryAreas = [];
  const coupons = [];
  const paymentMethods = [];

  // 1. Coconut Prices
  for (let i = 2; i < data.length; i++) {
    const row = data[i];
    if (!row[0] || String(row[0]).trim() === '' || String(row[0]).includes('ডেলিভারি')) break;
    if (String(row[5]).toUpperCase() === 'YES') {
      products.push({
        code: String(row[0]).trim(),
        name: String(row[1]).trim(),
        origin: String(row[2]).trim(),
        sizeInfo: String(row[3]).trim(),
        price: Number(row[4]) || 0
      });
    }
  }

  // Locate optional sections
  let deliveryStart = -1;
  let couponStart = -1;
  let paymentStart = -1;
  for (let i = 0; i < data.length; i++) {
    if (String(data[i][1]).trim() === 'Area_BN') deliveryStart = i + 1;
    if (String(data[i][0]).trim() === 'Coupon_Code') couponStart = i + 1;
    if (String(data[i][1]).trim() === 'Method_Name') paymentStart = i + 1;
  }

  if (deliveryStart > 0) {
    for (let i = deliveryStart; i < data.length; i++) {
      const row = data[i];
      if (!row[0] || String(row[0]).trim() === '' || String(row[0]).includes('কুপন')) break;
      deliveryAreas.push({
        code: String(row[0]).trim(),
        label: String(row[1]).trim(),
        charge: Number(row[2]) || 0
      });
    }
  }

  if (couponStart > 0) {
    for (let i = couponStart; i < data.length; i++) {
      const row = data[i];
      if (!row[0] || String(row[0]).trim() === '' || String(row[0]).includes('পেমেন্ট')) break;
      if (String(row[3]).toUpperCase() === 'YES') {
        coupons.push({
          code: String(row[0]).trim().toUpperCase(),
          type: String(row[1]).trim().toUpperCase(),
          value: Number(row[2]) || 0
        });
      }
    }
  }

  if (paymentStart > 0) {
    for (let i = paymentStart; i < data.length; i++) {
      const row = data[i];
      if (!row[0] || String(row[0]).trim() === '') break;
      if (String(row[4]).toUpperCase() === 'YES') {
        paymentMethods.push({
          code: String(row[0]).trim().toLowerCase(),
          name: String(row[1]).trim(),
          account: String(row[2]).trim(),
          instructions: String(row[3]).trim()
        });
      }
    }
  }

  return {
    products: products,
    deliveryAreas: deliveryAreas,
    coupons: coupons,
    paymentMethods: paymentMethods.length ? paymentMethods : DEFAULT_PAYMENT_METHODS
  };
}

/**
 * অর্ডার সাবমিট হলে আজকের তারিখের নামে শিট তৈরি করে (না থাকলে) এবং পেমেন্ট তথ্যসহ অর্ডার সংরক্ষণ করে
 */
function submitOrder(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    if (!payload) throw new Error('অর্ডার তথ্য পাওয়া যায়নি।');

    const name = String(payload.name || '').trim();
    const phone = String(payload.phone || '').trim();
    const address = String(payload.address || '').trim();
    const productCode = String(payload.productCode || '').trim();
    const deliveryCode = String(payload.deliveryCode || '').trim();
    const couponCode = String(payload.couponCode || '').trim().toUpperCase();
    const paymentCode = String(payload.paymentCode || 'cod').trim().toLowerCase();
    const senderAccount = String(payload.senderAccount || '').trim();
    const trxId = String(payload.trxId || '').trim();
    const quantity = parseInt(payload.quantity, 10);

    if (!name) throw new Error('অনুগ্রহ করে আপনার সম্পূর্ণ নাম লিখুন।');
    if (!/^01[3-9]\d{8}$/.test(phone)) {
      throw new Error('সঠিক ১১ ডিজিটের মোবাইল নাম্বার দিন (যেমন: 017XXXXXXXX)।');
    }
    if (!address) throw new Error('অনুগ্রহ করে সম্পূর্ণ ঠিকানা দিন।');
    if (isNaN(quantity) || quantity < 10) {
      throw new Error('সর্বনিম্ন ১০ পিস ডাব অর্ডার করতে হবে।');
    }

    const config = getConfig();
    const product = config.products.find(p => p.code === productCode);
    if (!product) throw new Error('নির্বাচিত ডাবের ধরন পাওয়া যায়নি।');

    const delivery = config.deliveryAreas.find(d => d.code === deliveryCode) || config.deliveryAreas[0];
    const payment = config.paymentMethods.find(m => m.code === paymentCode) || config.paymentMethods[0];

    if (payment.code !== 'cod' && (!senderAccount || !trxId)) {
      throw new Error('অনলাইন পেমেন্টের জন্য প্রেরকের নাম্বার/অ্যাকাউন্ট এবং TrxID/রেফারেন্স দিন।');
    }

    const unitPrice = product.price;
    const subtotal = unitPrice * quantity;
    const deliveryCharge = delivery ? delivery.charge : 0;

    let discount = 0;
    let appliedCoupon = '';
    if (couponCode) {
      const coupon = config.coupons.find(c => c.code === couponCode);
      if (coupon) {
        appliedCoupon = coupon.code;
        if (coupon.type === 'PERCENT') {
          discount = Math.round((subtotal * coupon.value) / 100);
        } else if (coupon.type === 'FLAT') {
          discount = Math.min(subtotal, coupon.value);
        }
      }
    }

    const totalPayable = Math.max(0, subtotal + deliveryCharge - discount);
    const paymentDetails = payment.code === 'cod'
      ? 'Cash on Delivery'
      : 'Sender: ' + senderAccount + ' | TrxID: ' + trxId;

    const now = new Date();
    const dateStr = Utilities.formatDate(now, TIMEZONE, 'yyyy-MM-dd');
    const timeStr = Utilities.formatDate(now, TIMEZONE, 'hh:mm:ss a');
    const dateCompact = Utilities.formatDate(now, TIMEZONE, 'yyyyMMdd');

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let dailySheet = ss.getSheetByName(dateStr);

    if (!dailySheet) {
      dailySheet = ss.insertSheet(dateStr);
      const headers = [
        'Order_ID', 'Order_Time', 'Customer_Name', 'Phone', 'Address',
        'Coconut_Type', 'Quantity', 'Unit_Price', 'Subtotal',
        'Delivery_Area', 'Delivery_Charge', 'Coupon_Code', 'Discount',
        'Total_Payable', 'Payment_Method', 'Payment_Details', 'Status'
      ];
      dailySheet.appendRow(headers);
      const headerRange = dailySheet.getRange(1, 1, 1, headers.length);
      headerRange.setFontWeight('bold')
        .setBackground('#0f5132')
        .setFontColor('#ffffff');
      dailySheet.setFrozenRows(1);
    }

    const nextSeq = dailySheet.getLastRow();
    const orderId = 'DAAB-' + dateCompact + '-' + ('000' + nextSeq).slice(-3);

    dailySheet.appendRow([
      orderId,
      timeStr,
      name,
      "'" + phone,
      address,
      product.name,
      quantity,
      unitPrice,
      subtotal,
      delivery ? delivery.label : '',
      deliveryCharge,
      appliedCoupon,
      discount,
      totalPayable,
      payment.name,
      paymentDetails,
      'Pending'
    ]);

    return {
      success: true,
      orderId: orderId,
      dateSheet: dateStr,
      productName: product.name,
      quantity: quantity,
      totalPayable: totalPayable,
      paymentMethod: payment.name
    };
  } finally {
    lock.releaseLock();
  }
}
