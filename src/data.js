export const branches = [
  { id: 'shibin', name: 'فرع شبين الكوم', address: 'شارع جمال عبد الناصر', phone: '010 0000 0001' },
  { id: 'menouf', name: 'فرع منوف', address: 'ميدان الساعة', phone: '010 0000 0002' },
];

export const areas = [
  { id: 'shibin', name: 'شبين الكوم', fee: 30, minutes: 60 },
  { id: 'menouf', name: 'منوف', fee: 30, minutes: 60 },
  { id: 'bagour', name: 'الباجور', fee: 40, minutes: 90 },
  { id: 'quwesna', name: 'قويسنا', fee: 40, minutes: 90 },
  { id: 'ashmoun', name: 'أشمون', fee: 45, minutes: 120 },
  { id: 'tala', name: 'تلا', fee: 45, minutes: 120 },
];

export const categories = [
  { id: 'wash', name: 'منظفات الغسيل' },
  { id: 'dish', name: 'سائل الأطباق' },
  { id: 'floor', name: 'منظفات الأرضيات' },
  { id: 'paper', name: 'الورقيات' },
  { id: 'care', name: 'العناية الشخصية' },
  { id: 'beauty', name: 'مستحضرات تجميل' },
  { id: 'home', name: 'أدوات منزلية' },
];

export const products = [
  { id: 'p1', name: 'سائل غسيل الأطباق 500 مل', brand: 'ديفا', size: '500 مل', cat: 'dish', price: 45, oldPrice: 55, sku: 'DV-500', barcode: '6221031998712', img: '/img/p1.jpg', stock: { shibin: 46, menouf: 28 }, desc: 'سائل مركز للأطباق، بيشيل الدهون من أول مرة وريحته ليمون منعشة. مناسب للأطباق والحلل.' },
  { id: 'p2', name: 'مسحوق غسيل أوتوماتيك 3 كجم', brand: 'أريال', size: '3 كجم', cat: 'wash', price: 320, oldPrice: 375, sku: 'AR-3KG-01', barcode: '6221031123457', img: '/img/p2.jpg', stock: { shibin: 12, menouf: 4 }, desc: 'مسحوق غسيل أوتوماتيك بتركيبة مركزة، بيشيل البقع الصعبة من أول غسلة والريحة بتفضل لحد أسبوع.' },
  { id: 'p3', name: 'مناديل مبللة 80 منديل', brand: 'فاين', size: '80 منديل', cat: 'paper', price: 38, sku: 'FN-80', barcode: '6221031456789', img: '/img/p3.jpg', stock: { shibin: 7, menouf: 21 }, desc: 'مناديل مبللة ناعمة على البشرة، مناسبة للمطبخ والاستخدام اليومي.' },
  { id: 'p4', name: 'منظف أرضيات 1 لتر', brand: 'بريل', size: '1 لتر', cat: 'floor', price: 62, oldPrice: 70, sku: 'BR-1L', barcode: '6221031223456', img: '/img/p4.jpg', stock: { shibin: 19, menouf: 9 }, desc: 'منظف أرضيات بريحة منعشة، بيلمع البلاط والسيراميك من غير ما يسيبه لزج.' },
  { id: 'p5', name: 'مناديل مطبخ 2 رول', brand: 'كلينكس', size: '2 رول', cat: 'paper', price: 55, sku: 'KL-2R', barcode: '6221031777888', img: '/img/p5.jpg', stock: { shibin: 34, menouf: 13 }, desc: 'مناديل مطبخ سميكة وماصة، بتستحمل الاستخدام في التنظيف وتجفيف الأيدي.' },
  { id: 'p6', name: 'صابون سائل للأيدي 500 مل', brand: 'لوكس', size: '500 مل', cat: 'care', price: 40, sku: 'LX-500', barcode: '6221031444555', img: '/img/p6.jpg', stock: { shibin: 11, menouf: 24 }, desc: 'صابون سائل لطيف على البشرة، بريحة عطرية خفيفة، مناسب للمطبخ والحمام.' },
  { id: 'p7', name: 'كلور مبيض 1 لتر', brand: 'كلوركس', size: '1 لتر', cat: 'floor', price: 28, sku: 'CL-1L', barcode: '6221031666777', img: '/img/p4.jpg', stock: { shibin: 52, menouf: 37 }, desc: 'مبيض ومطهر للأسطح والأرضيات، بيقضي على الجراثيم والبقع الصعبة.' },
  { id: 'p8', name: 'معطر أرضيات 2 لتر', brand: 'بريل', size: '2 لتر', cat: 'floor', price: 95, sku: 'BR-2L', barcode: '6221031888999', img: '/img/p1.jpg', stock: { shibin: 23, menouf: 16 }, desc: 'معطر ومنظف أرضيات بريحة تدوم، مناسب للاستخدام اليومي.' },
  { id: 'p9', name: 'مناديل ورقية 550 منديل', brand: 'فاين', size: '550 منديل', cat: 'paper', price: 42, sku: 'FN-550', barcode: '6221031333222', img: '/img/p3.jpg', stock: { shibin: 31, menouf: 18 }, desc: 'مناديل ورقية ناعمة، عبوة اقتصادية للبيت والسيارة.' },
  { id: 'p10', name: 'مسحوق غسيل عادي 5 كجم', brand: 'أريال', size: '5 كجم', cat: 'wash', price: 480, oldPrice: 540, sku: 'AR-5KG', barcode: '6221031000111', img: '/img/p2.jpg', stock: { shibin: 9, menouf: 6 }, desc: 'عبوة اقتصادية للعائلات الكبيرة، مناسبة للغسيل اليدوي والأوتوماتيك.' },
  { id: 'p11', name: 'منظف زجاج 500 مل', brand: 'جف', size: '500 مل', cat: 'home', price: 35, sku: 'JF-500', barcode: '6221031404040', img: '/img/p1.jpg', stock: { shibin: 44, menouf: 30 }, desc: 'منظف زجاج ومرايا، بيسيب السطح لامع من غير خطوط.' },
  { id: 'p12', name: 'شامبو 400 مل', brand: 'هيد آند شولدرز', size: '400 مل', cat: 'care', price: 175, oldPrice: 195, sku: 'HS-400', barcode: '6221031909090', img: '/img/p6.jpg', stock: { shibin: 15, menouf: 8 }, desc: 'شامبو ضد القشرة، مناسب للاستخدام اليومي وللشعر الدهني.' },
  { id: 'p13', name: 'سائل غسيل أوتوماتيك 2.5 لتر', brand: 'بيرسيل', size: '2.5 لتر', cat: 'wash', price: 135, oldPrice: 155, sku: 'PR-25', barcode: '6221032011001', img: '/img/ph-tall.jpg', stock: { shibin: 38, menouf: 22 }, desc: 'سائل غسيل مركز للأوتوماتيك، بيشيل البقع الصعبة وبيحافظ على لون الهدوم.' },
  { id: 'p14', name: 'مسحوق غسيل أوتوماتيك 6 كجم', brand: 'أريال', size: '6 كجم', cat: 'wash', price: 560, sku: 'AR-6KG-02', barcode: '6221032011002', img: '/img/ph-box.jpg', stock: { shibin: 6, menouf: 3 }, desc: 'عبوة عائلية اقتصادية للأوتوماتيك، ريحة تدوم لحد أسبوع.' },
  { id: 'p15', name: 'جل غسيل للملابس الملونة 1.8 لتر', brand: 'ديفا', size: '1.8 لتر', cat: 'wash', price: 115, sku: 'DV-G18', barcode: '6221032011003', img: '/img/ph-pump.jpg', stock: { shibin: 27, menouf: 14 }, desc: 'جل غسيل للهدوم الملونة، بيحافظ على اللون ومش بيبهت القماش.' },
  { id: 'p16', name: 'منعم أقمشة 1 لتر', brand: 'كومفورت', size: '1 لتر', cat: 'wash', price: 78, oldPrice: 89, sku: 'CM-1L', barcode: '6221032011004', img: '/img/ph-tall.jpg', stock: { shibin: 41, menouf: 25 }, desc: 'منعم أقمشة بريحة زهور، بيسيب الهدوم ناعمة ومكوية سهلة.' },
  { id: 'p17', name: 'مبيض أكسجيني 1 كجم', brand: 'فانيش', size: '1 كجم', cat: 'wash', price: 92, sku: 'VN-OX1', barcode: '6221032011005', img: '/img/ph-box.jpg', stock: { shibin: 18, menouf: 11 }, desc: 'مبيض أكسجيني آمن للألوان، بيشيل البقع من أول غسلة.' },
  { id: 'p18', name: 'سائل أطباق 1 لتر بريحة الليمون', brand: 'ديفا', size: '1 لتر', cat: 'dish', price: 68, sku: 'DV-D1L', barcode: '6221032011006', img: '/img/ph-tall.jpg', stock: { shibin: 52, menouf: 31 }, desc: 'سائل مركز للأطباق، بيرغّي كتير وبيشيل الدهون بسهولة.' },
  { id: 'p19', name: 'سائل أطباق 750 مل بريحة التفاح', brand: 'فيري', size: '750 مل', cat: 'dish', price: 85, oldPrice: 99, sku: 'FR-750', barcode: '6221032011007', img: '/img/ph-pump.jpg', stock: { shibin: 33, menouf: 19 }, desc: 'سائل أطباق بريحة التفاح، لطيف على الإيد ومش بيجففها.' },
  { id: 'p20', name: 'سائل أطباق 2.5 لتر اقتصادي', brand: 'ديفا', size: '2.5 لتر', cat: 'dish', price: 145, sku: 'DV-D25', barcode: '6221032011008', img: '/img/ph-tall.jpg', stock: { shibin: 14, menouf: 8 }, desc: 'عبوة اقتصادية للمطبخ، تكفي البيت لمدة شهر تقريباً.' },
  { id: 'p21', name: 'أقراص غسالة أطباق 30 قرص', brand: 'فينيش', size: '30 قرص', cat: 'dish', price: 310, oldPrice: 345, sku: 'FN-T30', barcode: '6221032011009', img: '/img/ph-box.jpg', stock: { shibin: 9, menouf: 4 }, desc: 'أقراص غسالة أطباق بكل مكوناتها، بتنضف وتلمع من غير شطف إضافي.' },
  { id: 'p22', name: 'منظف أرضيات 2 لتر لافندر', brand: 'بريل', size: '2 لتر', cat: 'floor', price: 98, oldPrice: 110, sku: 'BR-L2', barcode: '6221032011010', img: '/img/ph-tall.jpg', stock: { shibin: 29, menouf: 17 }, desc: 'منظف أرضيات بريحة اللافندر، بيلمع السيراميك من غير خطوط.' },
  { id: 'p23', name: 'منظف أرضيات 1 لتر صنوبر', brand: 'أجاكس', size: '1 لتر', cat: 'floor', price: 58, sku: 'AJ-P1', barcode: '6221032011011', img: '/img/p4.jpg', stock: { shibin: 37, menouf: 21 }, desc: 'منظف أرضيات قوي، بيرفع الدهون والأتربة من أول مرة.' },
  { id: 'p24', name: 'معطر ومطهر أرضيات 3 لتر', brand: 'كلوركس', size: '3 لتر', cat: 'floor', price: 135, sku: 'CL-A3', barcode: '6221032011012', img: '/img/ph-tall.jpg', stock: { shibin: 16, menouf: 9 }, desc: 'مطهر ومعطر للأرضيات، بيقضي على الجراثيم ويسيب ريحة منعشة.' },
  { id: 'p25', name: 'مطهر أسطح 500 مل بخاخ', brand: 'ديتول', size: '500 مل', cat: 'floor', price: 75, oldPrice: 85, sku: 'DT-S500', barcode: '6221032011013', img: '/img/ph-spray.jpg', stock: { shibin: 24, menouf: 15 }, desc: 'بخاخ مطهر للأسطح والمقابض، بيقضي على 99.9% من الجراثيم.' },
  { id: 'p26', name: 'منظف حمامات 750 مل', brand: 'هاربيك', size: '750 مل', cat: 'floor', price: 72, sku: 'HB-B750', barcode: '6221032011014', img: '/img/ph-spray.jpg', stock: { shibin: 22, menouf: 13 }, desc: 'منظف حمامات بيشيل الجير والصدأ من البلاط والحنفية.' },
  { id: 'p27', name: 'مناديل مطبخ 4 رول', brand: 'كلينكس', size: '4 رول', cat: 'paper', price: 95, oldPrice: 110, sku: 'KL-4R', barcode: '6221032011015', img: '/img/p5.jpg', stock: { shibin: 19, menouf: 10 }, desc: 'مناديل مطبخ سميكة وماصة، 4 رول في العبوة.' },
  { id: 'p28', name: 'مناديل ورقية 200 منديل علبة', brand: 'فاين', size: '200 منديل', cat: 'paper', price: 28, sku: 'FN-200', barcode: '6221032011016', img: '/img/ph-pouch.jpg', stock: { shibin: 64, menouf: 38 }, desc: 'علبة مناديل ناعمة للسيارة والمكتب، 200 منديل.' },
  { id: 'p29', name: 'مناديل مبللة 120 منديل', brand: 'فاين', size: '120 منديل', cat: 'paper', price: 52, sku: 'FN-W120', barcode: '6221032011017', img: '/img/p3.jpg', stock: { shibin: 31, menouf: 18 }, desc: 'مناديل مبللة بخلاصة الصبار، لطيفة على البشرة.' },
  { id: 'p30', name: 'مناديل سفرة 100 منديل', brand: 'زينة', size: '100 منديل', cat: 'paper', price: 22, sku: 'ZN-100', barcode: '6221032011018', img: '/img/ph-pouch.jpg', stock: { shibin: 70, menouf: 42 }, desc: 'مناديل سفرة ورقية، 2 طبقة، مناسبة للاستخدام اليومي.' },
  { id: 'p31', name: 'أكياس قمامة 30 كيس كبير', brand: 'كلينكس', size: '30 كيس', cat: 'paper', price: 48, sku: 'KL-B30', barcode: '6221032011019', img: '/img/ph-roll.jpg', stock: { shibin: 26, menouf: 14 }, desc: 'أكياس قمامة سميكة بمقاس كبير، 30 كيس.' },
  { id: 'p32', name: 'شامبو ضد القشرة 700 مل', brand: 'هيد آند شولدرز', size: '700 مل', cat: 'care', price: 235, oldPrice: 265, sku: 'HS-700', barcode: '6221032011020', img: '/img/ph-tall.jpg', stock: { shibin: 12, menouf: 7 }, desc: 'شامبو ضد القشرة للاستخدام اليومي، مناسب للشعر الدهني.' },
  { id: 'p33', name: 'صابون سائل استحمام 1 لتر', brand: 'لايف بوي', size: '1 لتر', cat: 'care', price: 125, sku: 'LB-1L', barcode: '6221032011021', img: '/img/ph-pump.jpg', stock: { shibin: 20, menouf: 12 }, desc: 'جل استحمام بريحة منعشة، لطيف على البشرة.' },
  { id: 'p34', name: 'معجون أسنان 100 مل', brand: 'سيجنال', size: '100 مل', cat: 'care', price: 38, sku: 'SG-100', barcode: '6221032011022', img: '/img/ph-tube.jpg', stock: { shibin: 45, menouf: 27 }, desc: 'معجون أسنان بالفلورايد، حماية من التسوس ونفس منعش.' },
  { id: 'p35', name: 'مزيل عرق رول أون 50 مل', brand: 'ريكسونا', size: '50 مل', cat: 'care', price: 65, oldPrice: 75, sku: 'RX-R50', barcode: '6221032011023', img: '/img/ph-tube.jpg', stock: { shibin: 28, menouf: 16 }, desc: 'مزيل عرق رول أون، حماية 48 ساعة.' },
  { id: 'p36', name: 'كريم مرطب لليدين 75 مل', brand: 'نيفيا', size: '75 مل', cat: 'beauty', price: 55, sku: 'NV-H75', barcode: '6221032011024', img: '/img/ph-jar.jpg', stock: { shibin: 34, menouf: 20 }, desc: 'كريم مرطب لليدين بخلاصة الجليسرين، بيمتص بسرعة.' },
  { id: 'p37', name: 'كريم أساس سائل 30 مل', brand: 'مايبيلين', size: '30 مل', cat: 'beauty', price: 280, oldPrice: 320, sku: 'MB-F30', barcode: '6221032011025', img: '/img/ph-pump.jpg', stock: { shibin: 7, menouf: 4 }, desc: 'كريم أساس سائل بتغطية متوسطة، متاح بدرجة بيج فاتح.' },
  { id: 'p38', name: 'ماسكارا حجم كثيف 10 مل', brand: 'بورجوا', size: '10 مل', cat: 'beauty', price: 175, sku: 'BR-M10', barcode: '6221032011026', img: '/img/ph-box.jpg', stock: { shibin: 11, menouf: 6 }, desc: 'ماسكارا لتكثيف الرموش، مقاومة للتلطخ طول اليوم.' },
  { id: 'p39', name: 'أحمر شفاه مطفي', brand: 'لوريال', size: '3.5 جم', cat: 'beauty', price: 210, oldPrice: 240, sku: 'LR-L35', barcode: '6221032011027', img: '/img/ph-tube.jpg', stock: { shibin: 9, menouf: 5 }, desc: 'أحمر شفاه مطفي بثبات طويل، درجة نود.' },
  { id: 'p40', name: 'ليفة غسيل أطباق 3 قطع', brand: 'سكوتش برايت', size: '3 قطع', cat: 'home', price: 32, sku: 'SC-S3', barcode: '6221032011028', img: '/img/ph-pouch.jpg', stock: { shibin: 48, menouf: 29 }, desc: 'ليفة غسيل أطباق خشن من ناحية وناعم من ناحية، 3 قطع.' },
  { id: 'p41', name: 'قفازات تنظيف مقاس وسط', brand: 'رويال', size: 'زوج', cat: 'home', price: 26, sku: 'RY-G1', barcode: '6221032011029', img: '/img/ph-box.jpg', stock: { shibin: 39, menouf: 23 }, desc: 'قفازات تنظيف مطاطية لحماية اليدين من المنظفات.' },
  { id: 'p42', name: 'شنطة تسوق قماش متينة', brand: 'السفير', size: 'مقاس كبير', cat: 'home', price: 45, sku: 'SF-B1', barcode: '6221032011030', img: '/img/ph-pouch.jpg', stock: { shibin: 60, menouf: 35 }, desc: 'شنطة تسوق قماش متينة، صديقة للبيئة وقابلة للغسيل.' },
];

export const seedOrders = [
  { id: 'ES-2026-0148', name: 'كريم محمد', phone: '010 6864 2659', branch: 'شبين الكوم', area: 'شبين الكوم', address: 'شارع جمال عبد الناصر، عمارة 12، الدور 3', items: [{ id: 'p2', qty: 1 }, { id: 'p1', qty: 2 }, { id: 'p5', qty: 1 }], subtotal: 465, fee: 30, total: 495, payment: 'كاش عند الاستلام', status: 'preparing', driver: 'محمد عبد الله', createdAt: '2026-12-09T14:15:00' },
  { id: 'ES-2026-0147', name: 'سارة إبراهيم', phone: '011 2233 4455', branch: 'منوف', area: 'منوف', address: 'شارع الجيش', items: [{ id: 'p2', qty: 1 }], subtotal: 320, fee: 0, total: 320, payment: 'InstaPay', status: 'payment_review', driver: '', createdAt: '2026-12-09T13:52:00' },
  { id: 'ES-2026-0146', name: 'أحمد سيد', phone: '012 3344 5566', branch: 'شبين الكوم', area: 'شبين الكوم', address: 'ميدان المحطة', items: [{ id: 'p10', qty: 2 }, { id: 'p4', qty: 3 }], subtotal: 1140, fee: 0, total: 1140, payment: 'كاش عند الاستلام', status: 'confirmed', driver: 'إسلام رجب', createdAt: '2026-12-09T12:30:00' },
  { id: 'ES-2026-0145', name: 'منى عبد الله', phone: '015 5566 7788', branch: 'منوف', area: 'منوف', address: 'شارع 23 يوليو', items: [{ id: 'p3', qty: 2 }, { id: 'p9', qty: 3 }], subtotal: 218, fee: 0, total: 218, payment: 'كاش عند الاستلام', status: 'whatsapp', driver: '', createdAt: '2026-12-09T11:44:00' },
  { id: 'ES-2026-0144', name: 'محمود فتحي', phone: '010 9988 7766', branch: 'شبين الكوم', area: 'شبين الكوم', address: 'شارع الثورة', items: [{ id: 'p12', qty: 4 }], subtotal: 700, fee: 60, total: 760, payment: 'كاش عند الاستلام', status: 'out_for_delivery', driver: 'محمد عبد الله', createdAt: '2026-12-09T10:20:00' },
  { id: 'ES-2026-0143', name: 'هبة مصطفى', phone: '011 1122 3344', branch: 'منوف', area: 'منوف', address: 'شارع الاستاد', items: [{ id: 'p8', qty: 1 }], subtotal: 95, fee: 0, total: 95, payment: 'كاش عند الاستلام', status: 'delivered', driver: 'إسلام رجب', createdAt: '2026-12-08T17:10:00' },
];

export const statusLabels = {
  whatsapp: 'مستني تأكيد واتساب',
  pending: 'جديد',
  confirmed: 'مؤكد',
  preparing: 'جاري التجهيز',
  out_for_delivery: 'خرج للتوصيل',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
  payment_review: 'مراجعة دفع',
};

export const statusSteps = [
  { key: 'pending', label: 'تم استلام الطلب', note: 'وصل للمتجر' },
  { key: 'preparing', label: 'جاري التجهيز', note: 'بنحضّر طلبك من الفرع' },
  { key: 'out_for_delivery', label: 'خرج للتوصيل', note: 'المندوب هيكلمك قبل الوصول' },
  { key: 'delivered', label: 'تم التسليم', note: 'شكراً لطلبك' },
];

export const money = (n) => `${n.toLocaleString('en-US')} ج.م`;
export const productById = (id) => products.find((p) => p.id === id);
