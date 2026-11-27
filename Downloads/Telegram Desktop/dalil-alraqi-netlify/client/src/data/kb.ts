// قاعدة المعرفة: الأعراض، أنواع السحر والحالات، الأدعية، البرامج العلاجية
// مصادر التصنيف: «الصارم البتار في التصدي للسحرة الأشرار» (وحيد عبد السلام بالي)،
// «وقاية الإنسان من الجن والشيطان» (وحيد بالي)، «فتح الحق المبين في علاج الصرع والسحر والعين» (عبد الله الطيار)،
// «الرقية الشرعية من الكتاب والسنة» (سعيد بن وهف القحطاني)، وتجارب الرقاة المعاصرين.
import versesJson from "./verses.json";

export type VerseBlock = {
  ref: string;
  surah: number;
  surahName: string;
  from: number;
  to: number;
  ayahs: { n: number; t: string }[];
};
export type VerseSet = { title: string; blocks: VerseBlock[] };
export const VERSES = versesJson as unknown as Record<string, VerseSet>;

export type GroupId = "delivery" | "purpose" | "other";
export const GROUPS: Record<GroupId, { name: string; hint: string }> = {
  delivery: { name: "طريقة وصول السحر", hint: "كيف وصل السحر إلى المريض" },
  purpose: { name: "نوع السحر وغرضه", hint: "ما الذي يستهدفه السحر" },
  other: { name: "حالات أخرى للتفريق", hint: "العين والحسد والمس" },
};

export type Category = {
  id: string;
  name: string;
  group: GroupId;
  desc: string; // وصف الحالة للمريض
  signs: string[]; // العلامات الأبرز (من كتب الرقية)
  verseSets: string[]; // مفاتيح من VERSES (يضاف لها العام تلقائياً)
  duas: string[]; // معرفات الأدعية
  program: string[]; // البرنامج المنزلي الخاص
  duration: string;
  video: string; // رابط افتراضي (قابل للتعديل من الإعدادات)
  videoLabel: string;
  reactions?: string[]; // ما يظهر على المريض أثناء الرقية
};


// القائمة تُملأ بعد الدخول من الخادم (محتوى محجوب)
export const CATEGORIES: Category[] = [];
export const CATEGORY_BY_ID: Record<string, Category> = {};

export type SymptomGroup = "sleep" | "body" | "psych" | "worship" | "family" | "life";
export const SYMPTOM_GROUPS: Record<SymptomGroup, string> = {
  sleep: "النوم والمنامات",
  body: "الجسد",
  psych: "النفس والسلوك",
  worship: "العبادة وأثناء سماع الرقية",
  family: "الزواج والأسرة والإنجاب",
  life: "بداية الأعراض والحياة العامة",
};

export type Symptom = { id: string; text: string; group: SymptomGroup; w: Record<string, number>; gen?: boolean; note?: string };

export const SYMPTOMS: Symptom[] = [
  // النوم
  { id: "s1", group: "sleep", text: "كوابيس متكررة ومزعجة", w: { mass: 2, hawatif: 2, ayn: 1, junun: 1 } },
  { id: "s2", group: "sleep", text: "رؤية القبور أو الأموات أو المقابر في المنام", w: { madfoon: 3, mass: 1 } },
  { id: "s3", group: "sleep", text: "رؤية الحفر أو التراب أو الأماكن المظلمة والكهوف", w: { madfoon: 3 } },
  { id: "s4", group: "sleep", text: "رؤية الأكل أو الشرب أو أن أحداً يطعمه في المنام", w: { makool: 3 } },
  { id: "s5", group: "sleep", text: "رؤية الماء القذر أو الرش أو المشي في ماء", w: { marshoosh: 3, water: 1 } },
  { id: "s6", group: "sleep", text: "رؤية البحار أو الأنهار أو الغرق أو الأسماك", w: { water: 3 } },
  { id: "s7", group: "sleep", text: "رؤية السقوط من مكان مرتفع أو الطيران أو الأشجار العالية", w: { muallaq: 3, hawatif: 1 } },
  { id: "s8", group: "sleep", text: "رؤية حيوانات تطارده (قطط، كلاب، أفاعٍ، جمال)", w: { mass: 3, hawatif: 1, ayn: 1 } },
  { id: "s9", group: "sleep", text: "سماع من يناديه باسمه في المنام", w: { hawatif: 3 } },
  { id: "s10", group: "sleep", text: "رؤية أن أحداً يأخذ شعره أو ثيابه أو أغراضه", w: { athar: 3 } },
  { id: "s11", group: "sleep", text: "رؤية العقد أو الحبال أو الأشياء المربوطة", w: { rabt: 2, athar: 1, zawaj: 1, tafriq: 1 } },
  { id: "s12", group: "sleep", text: "الأرق وصعوبة النوم", w: { mass: 2, ayn: 1, hawatif: 1, tahyeej: 1 } },
  { id: "s13", group: "sleep", text: "الكلام أو الصراخ أو الضحك أثناء النوم", w: { mass: 3 } },
  { id: "s14", group: "sleep", text: "الجاثوم (ثقل يكتم النفس أثناء النوم)", w: { mass: 2, madfoon: 1 } },
  { id: "s15", group: "sleep", text: "رؤية الدماء أو الأطفال الموتى في المنام", w: { injab: 3, nazif: 2 } },
  { id: "s16", group: "sleep", text: "رؤية النفس مقيّداً أو مسجوناً", w: { rabt: 2, rizq: 1, zawaj: 1, madfoon: 1 } },
  // الجسد
  { id: "b1", group: "body", text: "آلام المعدة أو المغص المستمر مع سلامة الفحوص", w: { makool: 3, ayn: 1 } },
  { id: "b2", group: "body", text: "انتفاخ وغازات وتجشؤ وغثيان متكرر", w: { makool: 3, ayn: 1 } },
  { id: "b3", group: "body", text: "ثقل في الصدر أو ضيق في التنفس", w: { madfoon: 2, ayn: 1, mass: 1, zawaj: 1 } },
  { id: "b4", group: "body", text: "آلام أو ثقل أو تنميل في الساقين والقدمين", w: { marshoosh: 3, ayn: 1 } },
  { id: "b5", group: "body", text: "صداع دائم أو متنقل لا يزول بالعلاج", w: { ayn: 2, zawaj: 2, khumul: 1, mass: 1, muallaq: 1 } },
  { id: "b6", group: "body", text: "دوخة ودوار وعدم اتزان", w: { muallaq: 2, mass: 1 } },
  { id: "b7", group: "body", text: "برودة أو حرارة في الأطراف أو تنقّل الألم في الجسد", w: { ayn: 3, mass: 1 } },
  { id: "b8", group: "body", text: "ألم في الظهر وأسفله وبين الكتفين", w: { ayn: 2, zawaj: 2, mass: 1 } },
  { id: "b9", group: "body", text: "صفرة الوجه وشحوبه وتساقط الشعر", w: { ayn: 3 } },
  { id: "b10", group: "body", text: "كثرة التعرق والتبول وضعف الشهية", w: { ayn: 2, makool: 1 } },
  { id: "b11", group: "body", text: "خفقان القلب دون سبب طبي", w: { ayn: 2, mass: 1 } },
  { id: "b12", group: "body", text: "ألم مزمن في عضو واحد مع سلامة الفحوص الطبية", w: { marad: 3, ayn: 1 } },
  { id: "b13", group: "body", text: "نوبات صرع أو تشنجات", w: { mass: 3, marad: 2, junun: 1 } },
  { id: "b14", group: "body", text: "شلل أو تعطل في حاسة أو عضو بلا سبب طبي", w: { marad: 3 } },
  { id: "b15", group: "body", text: "نزيف مستمر (استحاضة) لا ينقطع رغم العلاج", w: { nazif: 3 } },
  { id: "b16", group: "body", text: "الخمول والكسل والإرهاق الدائم", w: { khumul: 3, ayn: 2, madfoon: 1 } },
  { id: "b17", group: "body", text: "رائحة كريهة في الفم أو البطن لا تزول", w: { makool: 2 } },
  { id: "b18", group: "body", text: "أمراض جلدية أو حبوب وبقع بلا سبب واضح", w: { ayn: 2 } },
  // النفس
  { id: "p1", group: "psych", text: "ضيق الصدر والحزن والكآبة بلا سبب", w: { ayn: 2, khumul: 2, madfoon: 2, zawaj: 1 } },
  { id: "p2", group: "psych", text: "حب العزلة والانطواء والصمت الطويل", w: { khumul: 3, madfoon: 2 } },
  { id: "p3", group: "psych", text: "الشرود الذهني والنسيان الشديد", w: { junun: 2, khumul: 2, zawaj: 1 } },
  { id: "p4", group: "psych", text: "سماع أصوات في اليقظة دون رؤية أحد", w: { hawatif: 3, mass: 1 } },
  { id: "p5", group: "psych", text: "رؤية الأشياء على غير حقيقتها (الساكن متحركاً، الصغير كبيراً)", w: { takhyeel: 3 } },
  { id: "p6", group: "psych", text: "الشعور بوجود أحد في المكان أو رؤية خيالات", w: { takhyeel: 2, mass: 2, hawatif: 1 } },
  { id: "p7", group: "psych", text: "اضطراب الكلام وزيغ البصر وعدم الاستقرار في مكان", w: { junun: 3, mass: 1 } },
  { id: "p8", group: "psych", text: "إهمال المظهر والنظافة والهيام على الوجه", w: { junun: 3 } },
  { id: "p9", group: "psych", text: "العصبية الشديدة ونوبات الغضب المفاجئة", w: { tahyeej: 3, mass: 1, tafriq: 1 } },
  { id: "p10", group: "psych", text: "شهوة مفرطة مفاجئة أو ميول غير معهودة", w: { tahyeej: 3, mass: 1 } },
  { id: "p11", group: "psych", text: "الوسوسة الكثيرة والشك في المقربين", w: { hawatif: 2, mass: 2, tafriq: 1 } },
  { id: "p12", group: "psych", text: "الخوف والفزع بلا سبب", w: { mass: 2, hawatif: 1 } },
  { id: "p13", group: "psych", text: "النفور من البيت والضيق عند دخوله", w: { tafriq: 3, marshoosh: 1 } },
  // العبادة
  { id: "w1", group: "worship", text: "النفور من الأذان أو القرآن أو الضيق عند سماعهما", w: { mass: 3, makool: 1, madfoon: 1 } },
  { id: "w2", group: "worship", text: "الثقل والتكاسل الشديد عن الصلاة والذكر", w: { mass: 2, ayn: 2, khumul: 1 } },
  { id: "w3", group: "worship", text: "تثاؤب ودموع وتجشؤ أثناء سماع الرقية", w: { ayn: 3 } },
  { id: "w4", group: "worship", text: "غثيان أو قيء أو ألم في البطن أثناء الرقية", w: { makool: 3 } },
  { id: "w5", group: "worship", text: "ألم أو تنميل في القدمين أثناء الرقية", w: { marshoosh: 3 } },
  { id: "w6", group: "worship", text: "ضيق تنفس أو ثقل شديد أثناء الرقية", w: { madfoon: 2, mass: 1 } },
  { id: "w7", group: "worship", text: "صداع أو دوار أثناء الرقية", w: { muallaq: 2, ayn: 1 } },
  { id: "w8", group: "worship", text: "حركات لا إرادية أو تغيّر الصوت أو الإغماء أثناء الرقية", w: { mass: 3 } },
  // الأسرة
  { id: "f1", group: "family", text: "تحول مفاجئ من المحبة إلى البغض بين الزوجين", w: { tafriq: 3 } },
  { id: "f2", group: "family", text: "كثرة الخلافات لأتفه الأسباب وتضخيمها", w: { tafriq: 3, tahyeej: 1 } },
  { id: "f3", group: "family", text: "رؤية الزوج أو الزوجة في صورة قبيحة", w: { tafriq: 3 } },
  { id: "f4", group: "family", text: "حب مفرط وتعلق شديد أو طاعة عمياء لشخص", w: { mahabba: 3 } },
  { id: "f5", group: "family", text: "شوق غير طبيعي لشخص معين وعدم الصبر عنه", w: { mahabba: 3 } },
  { id: "f6", group: "family", text: "رفض الخُطّاب بلا سبب أو فشل الخطبة قبل إتمامها", w: { zawaj: 3 } },
  { id: "f7", group: "family", text: "ضيق شديد من العصر حتى منتصف الليل", w: { zawaj: 2, ayn: 1 } },
  { id: "f8", group: "family", text: "عجز الرجل عن أهله مع سلامته عند الفحص", w: { rabt: 3 } },
  { id: "f9", group: "family", text: "نفور المرأة من زوجها أو انعدام الإحساس عند المعاشرة", w: { rabt: 3, tafriq: 1 } },
  { id: "f10", group: "family", text: "تأخر الحمل مع سلامة الفحوص الطبية", w: { injab: 3, ayn: 1 } },
  { id: "f11", group: "family", text: "تكرار الإسقاط أو موت الأجنة", w: { injab: 3, nazif: 1 } },
  { id: "f12", group: "family", text: "ألم أسفل البطن والرحم بلا سبب طبي", w: { injab: 2, nazif: 1, rabt: 1 } },
  // الحياة
  { id: "l1", group: "life", text: "تعطّل الأمور عند اقترابها من الاكتمال", w: { rizq: 3, zawaj: 1, ayn: 1 } },
  { id: "l2", group: "life", text: "النفور من العمل أو الدراسة وعدم التركيز", w: { rizq: 2, ayn: 1, khumul: 1 } },
  { id: "l3", group: "life", text: "ضيق الرزق وذهاب المال بلا سبب", w: { rizq: 3, ayn: 1 } },
  { id: "l4", group: "life", text: "بدأت الأعراض بعد مدح أو مناسبة أو نعمة ظاهرة", w: { ayn: 3 } },
  { id: "l5", group: "life", text: "بدأت الأعراض بعد طعام أو شراب عند شخص مشكوك فيه", w: { makool: 3 } },
  { id: "l6", group: "life", text: "بدأت الأعراض بعد المرور في مكان أو تخطي شيء على العتبة", w: { marshoosh: 3 } },
  { id: "l7", group: "life", text: "بدأت الأعراض بعد فقدان شعر أو ثياب أو أغراض شخصية", w: { athar: 3 } },
  { id: "l8", group: "life", text: "بدأت الأعراض بعد فزع أو دخول مكان مهجور أو خرب", w: { mass: 3 } },
  // إضافات البحث الموسع
  { id: "n1", group: "body", text: "صداع يبدأ من الجيوب الأنفية أو خلف العينين", w: { mashmoom: 3, ayn: 1 } },
  { id: "n2", group: "body", text: "ضعف حاسة الشم أو التحسس الشديد من العطور والبخور", w: { mashmoom: 3 } },
  { id: "n3", group: "body", text: "عطاس وزكام وحكة في سقف الحلق بلا سبب", w: { mashmoom: 2 } },
  { id: "n4", group: "body", text: "كدمات زرقاء أو خضراء تظهر في الساقين بلا سبب", w: { marshoosh: 3, mass: 1 } },
  { id: "n5", group: "body", text: "ألم أسفل الظهر مع ألم الركبتين", w: { marshoosh: 2, madfoon: 1, ayn: 1 } },
  { id: "n6", group: "sleep", text: "احتلام متكرر أو أحلام معاشرة", w: { ishq: 3, tahyeej: 1 } },
  { id: "n7", group: "sleep", text: "الشعور بمن ينام بجانبه أو يلمسه في الفراش", w: { ishq: 3, mass: 1 } },
  { id: "n8", group: "sleep", text: "تكرر ظهور شخص بعينه في المنام", w: { ishq: 2, mahabba: 1 } },
  { id: "n9", group: "family", text: "كراهية الزواج أو النفور من الجنس الآخر", w: { ishq: 2, zawaj: 2 } },
  { id: "n10", group: "psych", text: "حب الجلوس الطويل في الحمام أو أمام المرآة", w: { ishq: 2 } },
  { id: "n11", group: "psych", text: "وساوس شديدة في الطهارة والصلاة وتكرار العبادة", w: { waswas: 3 } },
  { id: "n12", group: "psych", text: "أفكار سيئة في العقيدة يكرهها ولا يريدها", w: { waswas: 3 } },
  { id: "n13", group: "psych", text: "تكرار الأفعال والتحقق مراراً (إغلاق الباب، الغسل)", w: { waswas: 2 } },
  { id: "n14", group: "worship", text: "تثاؤب شديد عند الذكر يصعب إخراجه", w: { ayn: 2, rabt: 1 } },
  { id: "n15", group: "worship", text: "عطاس أو سيلان من الأنف أثناء الرقية", w: { mashmoom: 3 } },
  { id: "n16", group: "life", text: "تحسن ثم انتكاس قوي بعد كل فترة علاج", w: { madfoon: 2, athar: 2 } },
  { id: "n17", group: "family", text: "الطفل: بكاء شديد ليلاً وفزع بلا سبب طبي", w: { atfal: 3, ayn: 1 } },
  { id: "n18", group: "family", text: "الطفل: رفض الرضاعة أو الطعام فجأة وهزال", w: { atfal: 3, ayn: 1 } },
  // تفصيل الأعراض العامة
  { id: "d1", group: "body", text: "تنميل في الأطراف فقط دون ألم أو أعراض أخرى", w: { mass: 1, ayn: 1 } },
  { id: "d2", group: "worship", text: "تنميل أو حرارة تسري في الجسد عند آيات معينة وتزول بعدها", w: { mass: 2, ayn: 1, marshoosh: 1 } },
  { id: "d3", group: "body", text: "ألم يتنقل من عضو إلى آخر خلال اليوم", w: { ayn: 2, mass: 2 } },
  { id: "d4", group: "body", text: "رفّة أو انقباض متكرر في عضلات الجسد", w: { mass: 2 } },
  { id: "d5", group: "psych", text: "ضيق يشتد في وقت محدد يومياً (المغرب أو الليل)", w: { zawaj: 2, mass: 1, ayn: 1 } },
  { id: "d6", group: "sleep", text: "نوم كثير جداً دون الشعور بالراحة", w: { khumul: 2, ayn: 1 } },
  { id: "d7", group: "psych", text: "كره شخص بعينه دون سبب يعرفه", w: { tafriq: 2, mass: 1 } },
  { id: "d8", group: "worship", text: "نعاس شديد أو ثقل في الجفون عند الرقية فقط", w: { ayn: 1, mass: 1, khumul: 1 } },
  { id: "d9", group: "worship", text: "حرارة أو حرقة شديدة في الجسد عند الرقية", w: { mass: 2, makool: 1 } },
  { id: "d10", group: "life", text: "تتحسن الحالة خارج البيت وتسوء عند العودة إليه", w: { marshoosh: 2, madfoon: 1, tafriq: 1, hawatif: 1 } },
  // من علامات الشيخ خالد الحبشي (العين والحسد والمس العاشق)
  { id: "h1", group: "body", text: "جشاء (تكريع) كثير دون أكل، يزداد عند قراءة القرآن", w: { ayn: 3, mass: 1 } },
  { id: "h2", group: "body", text: "حكة أو هرش في الجسد بلا سبب جلدي", w: { ayn: 2, mass: 1 } },
  { id: "h3", group: "body", text: "كثرة البصق أو التفل", w: { ayn: 2 } },
  { id: "h4", group: "body", text: "حبوب ودمامل أو آثار على الجسد على شكل عين", w: { ayn: 3 } },
  { id: "h5", group: "body", text: "سواد تحت العينين وشحوب الوجه دون إجهاد", w: { ayn: 2, khumul: 1 } },
  { id: "h6", group: "body", text: "انتفاخ الجسم أو سمنة مع قلة الأكل", w: { ayn: 2, makool: 1 } },
  { id: "h7", group: "body", text: "تسلخ مفاجئ في الإبطين أو العورة", w: { ayn: 2, ishq: 1 } },
  { id: "h8", group: "body", text: "آلام عند فم المعدة أو قولون عصبي عجز عنه الأطباء", w: { ayn: 2, makool: 2 } },
  { id: "h9", group: "body", text: "المرض العضوي لا يستجيب لأفضل الأدوية حتى مع زيادة الجرعات", w: { ayn: 3, marad: 2 } },
  { id: "h10", group: "life", text: "ظهور النمل أو الذر فجأة وبكثرة في البيت دون منفذ", w: { ayn: 2, hawatif: 1 } },
  { id: "h11", group: "psych", text: "الشعور بالموت أو اليأس والرغبة في الخروج من البيت", w: { ayn: 2, mass: 1 } },
  { id: "h12", group: "life", text: "نعاس ونسيان عند المذاكرة أو الامتحانات أو الذهاب للدراسة", w: { ayn: 3 } },
  { id: "h13", group: "sleep", text: "رؤية القطط أو العقارب أو الوزغ أو النمل في المنام", w: { ayn: 2, mass: 2 } },
  { id: "h14", group: "sleep", text: "رؤية عين في المنام أو نساء متغطيات", w: { ayn: 3 } },
  { id: "h15", group: "sleep", text: "رؤية قريب أو معروف ينظر بحقد أو يتكلم عنه", w: { ayn: 3, tafriq: 1 } },
  { id: "h16", group: "family", text: "شم روائح عطرية في الغرفة دون معرفة مصدرها", w: { ishq: 3, mass: 1 } },
  { id: "h17", group: "family", text: "وخز أو ألم تحت السرة بإصبعين، أو حركات في العورة", w: { ishq: 3, rabt: 1 } },
  { id: "h18", group: "family", text: "الزوجة تشعر أثناء الجماع أو بعده أن غير زوجها يجامعها", w: { ishq: 3 } },
  { id: "h19", group: "family", text: "إيجاد شعر غريب على الجسد أو في الثياب", w: { ishq: 3 } },
  { id: "h20", group: "family", text: "بكاء الفتاة عند الخطبة أو رفضها بعد الموافقة بلا عذر", w: { ishq: 2, zawaj: 2 } },
  { id: "h21", group: "life", text: "تظهر الأعراض عند لقاء شخص معين أو دخول مكان معين", w: { ayn: 2, marshoosh: 1, madfoon: 1 } },
  { id: "h22", group: "life", text: "يرتاح عند السفر وتعود الأعراض عند الرجوع", w: { madfoon: 2, marshoosh: 2, hawatif: 1 } },
  { id: "h23", group: "worship", text: "قيء أو صراخ عند رشه بماء مقروء أو شمّ المسك", w: { mass: 2, makool: 1 } },
  { id: "h24", group: "worship", text: "تأثر شديد عند رشه بماء وضوء شخص معين", w: { ayn: 3 } },
];

// الأعراض العامة: كثيرة الأسباب (عضوية ونفسية)، فلا يُبنى عليها حكم منفردة
const GENERAL_IDS = ["h2", "h3", "h5", "h11", "s1", "s12", "b5", "b6", "b8", "b10", "b11", "b16", "b18", "p1", "p3", "p9", "p12", "d1", "d4", "d6", "w2", "l2", "l3"];
// متى يكون للعرض دلالة — يظهر للراقي عند اختياره
const NOTES: Record<string, string> = {
  d1: "التنميل وحده دون ألم أو أعراض أخرى ضعيف الدلالة جداً؛ أسبابه الشائعة طبية: وضعية الجلوس، نقص فيتامين ب١٢، السكري، أو انضغاط الأعصاب. لا يُعتبر قرينة إلا إذا اقترن بأعراض أخرى أو كان يظهر ويشتد عند سماع الرقية في كل وضعيات الجلوس.",
  h1: "من أشهر علامات العين عند الشيخ خالد الحبشي إذا ازداد عند القرآن، أما الجشاء مع الأكل فغالباً هضمي.",
  h9: "عدم استجابة الجسد لأفضل الأدوية قرينة يذكرها الحبشي للعين، بعد التأكد من صحة التشخيص الطبي والالتزام بالدواء.",
  h23: "القيء وحده بعد الماء المقروء لا يدل على السحر كما ينبّه الحبشي؛ يُنظر إليه مع بقية القرائن.",
  h24: "إن تأثر المريض بماء وضوء شخص بعينه دلّ على احتمال أن العين منه، ولا يُتّهم أحد بلا بيّنة.",
  b4: "يقوى إذا صاحبه ثقل وألم في الساقين، أو كدمات بلا سبب، أو اشتد عند الرقية. أما التنميل العابر وحده فغالباً عضوي.",
  w5: "جرّب القراءة على المريض جالساً بوضعيات مختلفة؛ إن ظهر التنميل في كل حال كان قرينة، وإن ظهر في وضعية واحدة فسببه انحباس الدم.",
  d2: "تأثر الجسد بآيات بعينها قرينة معتبرة عند الرقاة، لكنها ليست دليلاً قاطعاً على نوع الإصابة.",
  b5: "الصداع من أعمّ الأعراض؛ يقوى إذا كان متنقلاً لا يستجيب للمسكنات ويشتد عند الرقية، ويضعف إن كان له سبب معروف (نظر، ضغط، جيوب).",
  b6: "الدوار قد يكون من الأذن الداخلية أو الضغط أو فقر الدم؛ تُطلب الفحوص قبل اعتباره.",
  b11: "الخفقان يحتاج فحص القلب والغدة الدرقية أولاً، وقد يكون من القلق.",
  b16: "الخمول الدائم كثيراً ما يكون من نقص الحديد أو فيتامين د أو الغدة؛ يقوى إذا ثقل جداً عند الطاعات خاصة.",
  p1: "الحزن والضيق قد يكون اكتئاباً يحتاج مختصاً نفسياً، ولا تعارض بين العلاج النفسي والرقية.",
  p12: "الخوف بلا سبب قد يكون قلقاً أو نوبات هلع؛ يقوى إذا بدأ بعد حادثة فزع أو دخول مكان مهجور.",
  s1: "الكوابيس العامة شائعة مع الضغط النفسي؛ أدلّ منها الرؤى المتكررة المحددة (القبور، الماء، الحيوانات المطاردة).",
  s12: "الأرق له أسباب كثيرة (القهوة، الهاتف، القلق)؛ يقوى إذا صاحبه ضيق عند الأذكار.",
  b1: "يقوى جداً إذا كانت الفحوص سليمة وبدأ بعد طعام عند شخص مشكوك فيه، أو اشتد عند شرب الماء المقروء.",
  w3: "التثاؤب والدموع عند الرقية من أشهر علامات العين عند الرقاة، وقد تحدث لغير المصاب أيضاً بسبب النعاس.",
  w8: "من أقوى القرائن على المس، لكن يُستبعد الصرع العضوي بتخطيط الدماغ.",
  b13: "التشنجات تستلزم تخطيط دماغ عند طبيب أعصاب قبل نسبتها للمس.",
  n4: "الكدمات المفاجئة التي تختفي فجأة أدلّ من الكدمات الثابتة؛ يُفحص الدم والصفائح أولاً.",
  l4: "ارتباط بداية الأعراض بحدث محدد من أقوى ما يُستدل به على نوع الإصابة.",
  l5: "ارتباط بداية الأعراض بحدث محدد من أقوى ما يُستدل به على نوع الإصابة.",
  l6: "ارتباط بداية الأعراض بحدث محدد من أقوى ما يُستدل به على نوع الإصابة.",
};
for (const s of SYMPTOMS) {
  if (GENERAL_IDS.includes(s.id)) s.gen = true;
  if (NOTES[s.id]) s.note = NOTES[s.id];
}

/* ——— تفصيل العرض: الشدة وسلوكه مع الرقية والسبب الطبي ———
   يُخزَّن العرض كنص: "b4" أو "b4:3rn"
   1/2/3 = الشدة، r = يشتد عند الرقية، n = الفحوص سليمة، m = له سبب طبي معروف */
export type SymDetail = { id: string; sev: 1 | 2 | 3; r: boolean; n: boolean; m: boolean };
export function parseSym(v: string): SymDetail {
  const [id, f = ""] = v.split(":");
  const sev = (f.includes("1") ? 1 : f.includes("3") ? 3 : 2) as 1 | 2 | 3;
  return { id, sev, r: f.includes("r"), n: f.includes("n"), m: f.includes("m") };
}
export function encodeSym(d: SymDetail): string {
  const f = (d.sev !== 2 ? String(d.sev) : "") + (d.r ? "r" : "") + (d.n ? "n" : "") + (d.m ? "m" : "");
  return f ? `${d.id}:${f}` : d.id;
}
export const SEV_NAMES = { 1: "خفيف", 2: "متوسط", 3: "شديد" } as const;
export function symLabel(v: string): string {
  const d = parseSym(v);
  const s = SYMPTOM_BY_ID[d.id];
  if (!s) return "";
  const extra = [d.sev !== 2 ? SEV_NAMES[d.sev] : "", d.r ? "يشتد عند الرقية" : "", d.n ? "الفحوص سليمة" : "", d.m ? "له سبب طبي" : ""].filter(Boolean);
  return extra.length ? `${s.text} (${extra.join("، ")})` : s.text;
}
function factor(d: SymDetail, s: Symptom) {
  return ({ 1: 0.6, 2: 1, 3: 1.35 }[d.sev]) * (d.r ? 1.6 : 1) * (d.n ? 1.15 : 1) * (d.m ? 0.2 : 1) * (s.gen && !d.r ? 0.6 : 1);
}

/** تقييم جودة الأعراض قبل الحكم */
export function assess(values: string[]) {
  const ds = values.map(parseSym).filter((d) => SYMPTOM_BY_ID[d.id]);
  const specific = ds.filter((d) => (!SYMPTOM_BY_ID[d.id].gen || d.r) && !d.m);
  const notes: string[] = [];
  let quality: "كافية" | "محدودة" | "ضعيفة" = "كافية";
  if (!ds.length) return { quality: "ضعيفة" as const, notes, specific: 0 };
  if (specific.length === 0) {
    quality = "ضعيفة";
    notes.push("كل الأعراض المحددة عامة ولها أسباب عضوية أو نفسية شائعة، فلا تكفي وحدها للحكم بسحر أو مس أو عين. يُكتفى بالرقية العامة والتحصين مع مراجعة الطبيب.");
  } else if (specific.length < 3) {
    quality = "محدودة";
    notes.push("القرائن المميزة قليلة؛ الترجيح مبدئي ويتأكد بملاحظة المريض أثناء الرقية وفي الجلسات اللاحقة.");
  }
  if (ds.some((d) => d.m)) notes.push("بعض الأعراض لها سبب طبي معروف، فخُفّف وزنها في الترجيح.");
  if (ds.some((d) => d.r)) notes.push("اشتداد العرض عند الرقية قرينة معتبرة عند الرقاة، وليست دليلاً قطعياً.");
  if (ds.some((d) => SYMPTOM_BY_ID[d.id].gen && !d.n && !d.r)) notes.push("للأعراض العامة: اسأل عن الفحوص الطبية، فسلامتها ترفع من دلالة العرض.");
  return { quality, notes, specific: specific.length };
}

export const SYMPTOM_BY_ID: Record<string, Symptom> = Object.fromEntries(SYMPTOMS.map((s) => [s.id, s]));

export type Dua = { id: string; title: string; text: string; source: string; count?: string };
export const DUAS: Record<string, Dua> = {
  kalimat: { id: "kalimat", title: "التعوّذ بكلمات الله التامات", text: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ", source: "رواه مسلم", count: "ثلاث مرات صباحاً ومساءً" },
  rabbannas: { id: "rabbannas", title: "رقية النبي ﷺ", text: "اللَّهُمَّ رَبَّ النَّاسِ، أَذْهِبِ الْبَأْسَ، اشْفِ أَنْتَ الشَّافِي، لَا شِفَاءَ إِلَّا شِفَاؤُكَ، شِفَاءً لَا يُغَادِرُ سَقَمًا", source: "متفق عليه", count: "ثلاث مرات مع وضع اليد على المريض" },
  jibril: { id: "jibril", title: "رقية جبريل عليه السلام", text: "بِسْمِ اللَّهِ أَرْقِيكَ، مِنْ كُلِّ شَيْءٍ يُؤْذِيكَ، مِنْ شَرِّ كُلِّ نَفْسٍ أَوْ عَيْنِ حَاسِدٍ، اللَّهُ يَشْفِيكَ، بِسْمِ اللَّهِ أَرْقِيكَ", source: "رواه مسلم", count: "ثلاث مرات" },
  yubrik: { id: "yubrik", title: "رقية جبريل (رواية أخرى)", text: "بِاسْمِ اللَّهِ يُبْرِيكَ، وَمِنْ كُلِّ دَاءٍ يَشْفِيكَ، وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ، وَشَرِّ كُلِّ ذِي عَيْنٍ", source: "رواه مسلم", count: "ثلاث مرات" },
  lamma: { id: "lamma", title: "تعويذ النبي ﷺ للحسن والحسين", text: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّةِ، مِنْ كُلِّ شَيْطَانٍ وَهَامَّةٍ، وَمِنْ كُلِّ عَيْنٍ لَامَّةٍ", source: "رواه البخاري", count: "ثلاث مرات" },
  alam: { id: "alam", title: "دعاء موضع الألم", text: "بِسْمِ اللَّهِ (ثَلَاثًا)، أَعُوذُ بِاللَّهِ وَقُدْرَتِهِ مِنْ شَرِّ مَا أَجِدُ وَأُحَاذِرُ (سَبْعًا)", source: "رواه مسلم", count: "مع وضع اليد على موضع الألم" },
  asalullah: { id: "asalullah", title: "دعاء عيادة المريض", text: "أَسْأَلُ اللَّهَ الْعَظِيمَ، رَبَّ الْعَرْشِ الْعَظِيمِ، أَنْ يَشْفِيَكَ", source: "رواه أبو داود والترمذي", count: "سبع مرات" },
  bismillah3: { id: "bismillah3", title: "ذكر الحفظ", text: "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ، وَهُوَ السَّمِيعُ الْعَلِيمُ", source: "رواه أبو داود والترمذي", count: "ثلاث مرات صباحاً ومساءً" },
  hamazat: { id: "hamazat", title: "التعوّذ من همزات الشياطين", text: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ غَضَبِهِ وَعِقَابِهِ، وَشَرِّ عِبَادِهِ، وَمِنْ هَمَزَاتِ الشَّيَاطِينِ وَأَنْ يَحْضُرُونِ", source: "رواه أبو داود والترمذي", count: "عند النوم والفزع" },
  karb: { id: "karb", title: "دعاء الكرب", text: "لَا إِلَهَ إِلَّا اللَّهُ الْعَظِيمُ الْحَلِيمُ، لَا إِلَهَ إِلَّا اللَّهُ رَبُّ الْعَرْشِ الْعَظِيمِ، لَا إِلَهَ إِلَّا اللَّهُ رَبُّ السَّمَاوَاتِ وَرَبُّ الْأَرْضِ وَرَبُّ الْعَرْشِ الْكَرِيمِ", source: "متفق عليه", count: "عند الضيق" },
  hamm: { id: "hamm", title: "دعاء الهم والحزن", text: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْبُخْلِ وَالْجُبْنِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ", source: "رواه البخاري", count: "صباحاً ومساءً" },
  allif: { id: "allif", title: "دعاء التأليف بين القلوب", text: "اللَّهُمَّ أَلِّفْ بَيْنَ قُلُوبِنَا، وَأَصْلِحْ ذَاتَ بَيْنِنَا، وَاهْدِنَا سُبُلَ السَّلَامِ", source: "رواه أبو داود", count: "يُكثر منه" },
  jima: { id: "jima", title: "دعاء قبل المعاشرة", text: "بِسْمِ اللَّهِ، اللَّهُمَّ جَنِّبْنَا الشَّيْطَانَ، وَجَنِّبِ الشَّيْطَانَ مَا رَزَقْتَنَا", source: "متفق عليه", count: "قبل المعاشرة" },
  zakariya: { id: "zakariya", title: "دعاء زكريا عليه السلام", text: "رَبِّ هَبْ لِي مِنْ لَدُنْكَ ذُرِّيَّةً طَيِّبَةً إِنَّكَ سَمِيعُ الدُّعَاءِ ۞ رَبِّ لَا تَذَرْنِي فَرْدًا وَأَنْتَ خَيْرُ الْوَارِثِينَ", source: "آل عمران ٣٨، الأنبياء ٨٩", count: "يُكثر منه" },
  musa: { id: "musa", title: "دعاء موسى عليه السلام", text: "رَبِّ إِنِّي لِمَا أَنْزَلْتَ إِلَيَّ مِنْ خَيْرٍ فَقِيرٌ", source: "القصص ٢٤", count: "يُكثر منه" },
  kifaya: { id: "kifaya", title: "دعاء الكفاية", text: "اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ، وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ", source: "رواه الترمذي", count: "يُكثر منه" },
  tahlil100: { id: "tahlil100", title: "حرز من الشيطان", text: "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ", source: "متفق عليه", count: "مئة مرة يومياً" },
};

export const GENERAL_PROGRAM: string[] = [
  "المحافظة على الصلوات الخمس في وقتها، والبقاء على طهارة قدر الإمكان.",
  "أذكار الصباح والمساء كاملة، وأذكار النوم (آية الكرسي، المعوذات ثلاثاً مع النفث في الكفين ومسح الجسد).",
  "قراءة سورة البقرة في البيت يومياً أو كل ثلاثة أيام على الأقل؛ «إن الشيطان ينفر من البيت الذي تُقرأ فيه سورة البقرة» (مسلم).",
  "ماء الرقية: يُقرأ على ماء الفاتحة وآية الكرسي وخواتيم البقرة والمعوذات، فيُشرب منه صباحاً ومساءً ويُغتسل منه.",
  "العسل والحبة السوداء على الريق، وزيت الزيتون المقروء عليه دهناً على مواضع الألم.",
  "الاستماع إلى الرقية المرفقة مرة يومياً على الأقل بإنصات وتدبّر.",
  "الإكثار من الاستغفار والصدقة، وترك المعاصي وسماع المعازف، وإخراج الصور والتماثيل من البيت.",
  "اليقين بأن الشفاء من الله وحده، والصبر وعدم استعجال النتيجة، وعدم الذهاب إلى السحرة والمشعوذين.",
];

export type Score = { id: string; score: number; matched: string[]; pct: number; level: "قوي" | "متوسط" | "ضعيف" };

export function diagnose(symptomIds: string[]): Score[] {
  const acc: Record<string, { score: number; matched: string[]; spec: number; strong: number }> = {};
  for (const raw of symptomIds) {
    const d = parseSym(raw);
    const s = SYMPTOM_BY_ID[d.id];
    if (!s) continue;
    const f = factor(d, s);
    const isSpec = (!s.gen || d.r) && !d.m;
    for (const [cid, w] of Object.entries(s.w)) {
      acc[cid] ??= { score: 0, matched: [], spec: 0, strong: 0 };
      acc[cid].score += w * f;
      acc[cid].matched.push(d.id);
      if (isSpec) acc[cid].spec++;
      if (isSpec && w >= 3) acc[cid].strong++;
    }
  }
  const list = Object.entries(acc).map(([id, v]) => ({ id, ...v, score: Math.round(v.score * 10) / 10 }));
  const max = Math.max(1, ...list.map((l) => l.score));
  return list
    .map(({ spec, strong, ...l }) => {
      let level: Score["level"] = l.score >= 7 || strong >= 2 ? "قوي" : l.score >= 4 ? "متوسط" : "ضعيف";
      if (spec === 0) level = "ضعيف"; // أعراض عامة فقط
      else if (spec === 1 && level === "قوي") level = "متوسط";
      return { ...l, pct: Math.round((l.score / max) * 100), level };
    })
    .sort((a, b) => b.score - a.score);
}

export const toArabicDigits = (v: string | number) => String(v).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);
