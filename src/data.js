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
