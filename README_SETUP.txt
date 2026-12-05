ডাবের ব্যবসা — Google Apps Script সেটআপ ও পেমেন্ট নির্দেশিকা
=============================================================

১. আপনার Google Sheet খুলুন এবং Price_Settings ট্যাবে যান।
   - চাইলে দাম, ডেলিভারি চার্জ ও কুপন কোড পরিবর্তন করতে পারবেন।
   - bKash, Nagad, mCash ও Bank Transfer নাম্বার সরাসরি `Code.gs`-এর উপরের `DEFAULT_PAYMENT_METHODS` অংশে বসাতে পারেন, অথবা `Price_Settings` শিটে Row 20 থেকে নিচের কলামগুলো যোগ করতে পারেন:
     Code | Method_Name | Account_Info | Instructions | Active
     cod | Cash on Delivery | পণ্য হাতে পেয়ে টাকা পরিশোধ | ডেলিভারির সময় নগদ টাকা দিন | YES
     bkash | bKash | আপনার বিকাশ নাম্বার | Send Money করে নিচে প্রেরকের নাম্বার ও TrxID দিন | YES
     nagad | Nagad | আপনার নগদ নাম্বার | Send Money করে নিচে প্রেরকের নাম্বার ও TrxID দিন | YES
     mcash | mCash | আপনার এমক্যাশ নাম্বার | Send Money করে নিচে প্রেরকের নাম্বার ও TrxID দিন | YES
     bank | Direct Bank Transfer | ব্যাংকের নাম, অ্যাকাউন্ট নাম, নাম্বার ও ব্রাঞ্চ | ট্রান্সফার করে নিচে অ্যাকাউন্ট নাম ও রেফারেন্স/TrxID দিন | YES

২. Google Sheet থেকে Extensions > Apps Script এ যান।
   - `Code.gs` এবং `Index.html` আপডেট করে Save করুন।
   - Deploy > Manage deployments > Edit (পেন্সিল আইকন) > Version: New version > Deploy করুন।

৩. অর্ডার এলে প্রতিদিনের তারিখের শিটে (যেমন `2026-12-04`) Payment_Method ও Payment_Details (Sender + TrxID) অটোমেটিক সেভ হবে।
