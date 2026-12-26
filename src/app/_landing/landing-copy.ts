import type { AppLocale } from "@/i18n/config";
import type { PlanId } from "@/lib/billing/plans";

type Copy = {
  nav: { features: string; audience: string; pricing: string; demo: string; login: string; register: string };
  hero: {
    badge: string;
    title: string;
    titleAccent: string;
    subtitle: string;
    primary: string;
    secondary: string;
    note: string;
    /** Labels for the three hero stats (trial days, setup minutes, currencies). */
    statLabels: [string, string, string];
    card: {
      title: string;
      live: string;
      overdue: string;
      dueToday: string;
      paid: string;
      collected: string;
      collectedNote: string;
      /** Sample customer names used in the decorative mockups. */
      names: [string, string, string];
    };
  };
  audience: { title: string; subtitle: string; items: { title: string; text: string }[] };
  features: {
    title: string;
    subtitle: string;
    items: { title: string; text: string }[];
    /** Labels inside the small UI mockups of the feature cards. */
    visual: {
      debtorPaid: string;
      cash: string;
      card: string;
      receipt: string;
      reminder: string;
      reminderText: string;
      rating: string;
      supplier: string;
      weekly: string;
      seller: string;
      permAdd: string;
      permDelete: string;
    };
  };
  pricing: {
    title: string;
    subtitle: string;
    perMonth: string;
    shops: (n: number | null) => string;
    users: (n: number | null) => string;
    debtors: (n: number | null) => string;
    everything: string;
    yearly: string;
    cta: string;
    popular: string;
    currency: string;
    plans: Record<PlanId, { name: string; text: string }>;
  };
  demo: { title: string; text: string; cta: string };
  faq: { title: string; items: { q: string; a: string }[] };
  footer: { tagline: string };
};

export const LANDING_COPY: Record<AppLocale, Copy> = {
  uz: {
    nav: {
      features: "Imkoniyatlar",
      audience: "Kimlar uchun",
      pricing: "Narxlar",
      demo: "Demo",
      login: "Kirish",
      register: "Bepul boshlash",
    },
    hero: {
      badge: "Nasiya daftari endi telefoningizda",
      title: "Do'kondagi qarzlarni daftarsiz,",
      titleAccent: "aniq va tez yuriting",
      subtitle:
        "EasyDebt kim qancha qarzdorligini, kim qachon to'lashini va o'zingiz yetkazib beruvchilarga qancha qarzdor ekaningizni bitta joyda ko'rsatadi.",
      primary: "14 kun bepul sinab ko'rish",
      secondary: "Demoni ko'rish",
      note: "Karta kerak emas. 2 daqiqada ishga tushadi.",
      statLabels: ["kun bepul sinov", "daqiqada ishga tushadi", "valyuta: UZS, KZT, RUB"],
      card: {
        title: "Jami qarzdorlik",
        live: "Jonli hisob",
        overdue: "Muddati o'tgan",
        dueToday: "Bugun to'laydi",
        paid: "To'landi",
        collected: "Shu oy yig'ildi",
        collectedNote: "Oldingi oyga nisbatan",
        names: ["Aleksey Petrov", "Marina Sokolova", "Igor Smirnov"],
      },
    },
    audience: {
      title: "Kimlar uchun",
      subtitle: "Mijozlarga nasiyaga mol beradigan har qanday savdo uchun.",
      items: [
        { title: "Oziq-ovqat do'konlari", text: "Mahalla do'koni, minimarket va supermarketlar." },
        { title: "Ulgurji savdo", text: "Doimiy xaridorlar bilan qarz va to'lov hisob-kitobi." },
        { title: "Qurilish mollari", text: "Ustalar va brigadalarning katta va uzoq qarzlari." },
        { title: "Dorixona va xizmatlar", text: "Kichik, lekin ko'p sonli qarzlarni yo'qotmaslik." },
      ],
    },
    features: {
      title: "Nimalar qila oladi",
      subtitle: "Kundalik ish uchun kerak bo'lgan hamma narsa, ortiqchasiz.",
      items: [
        { title: "Qarzdorlar va qarzlar", text: "Har bir mijozning qarzi, to'lovlari va tarixi bir sahifada." },
        { title: "To'lov va chek", text: "Naqd, Click yoki karta bilan to'lovni yozing va chek chiqaring." },
        { title: "Eslatmalar", text: "Kim qachon to'lashi kerakligi haqida o'z vaqtida xabar oling." },
        { title: "Mijoz reytingi", text: "Kim o'z vaqtida to'laydi, kim kechiktiradi: limit va reyting." },
        { title: "Mening qarzlarim", text: "Yetkazib beruvchilarga qarzlaringiz va to'lovlaringiz alohida." },
        { title: "Hisobotlar va Excel", text: "Kunlik, oylik hisobotlar va Excel/PDF eksport." },
        { title: "Mijozga havola", text: "Mijoz o'z qarzini havola yoki QR orqali o'zi ko'radi." },
        { title: "Xodimlar va ruxsatlar", text: "Sotuvchi faqat kerakli amallarni bajara oladi." },
      ],
      visual: {
        debtorPaid: "65% to'landi",
        cash: "Naqd",
        card: "Karta",
        receipt: "Chek",
        reminder: "Eslatma",
        reminderText: "bugun to'lash kuni",
        rating: "Reyting",
        supplier: "Ulgurji baza",
        weekly: "Haftalik tushum",
        seller: "Sotuvchi",
        permAdd: "Qarz qo'shish",
        permDelete: "Qarzni o'chirish",
      },
    },
    pricing: {
      title: "Narxlar",
      subtitle: "Har bir tarifda 14 kunlik bepul sinov. Istalgan payt tarifni almashtirish mumkin.",
      perMonth: "/ oy",
      shops: (n) => (n === null ? "Cheksiz magazin va filial" : n === 1 ? "1 ta magazin" : `${n} tagacha magazin`),
      users: (n) => (n === null ? "Cheksiz xodim" : `${n} tagacha xodim`),
      debtors: (n) => (n === null ? "Cheksiz qarzdor" : `${n.toLocaleString("ru-RU")} tagacha qarzdor`),
      everything: "Barcha imkoniyatlar",
      yearly: "Yillik to'lovda 2 oy bepul",
      cta: "Bepul boshlash",
      popular: "Ommabop",
      currency: "Valyuta",
      plans: {
        start: { name: "Start", text: "Bitta kichik do'kon uchun" },
        business: { name: "Biznes", text: "Bir nechta sotuvchili do'kon uchun" },
        pro: { name: "Pro", text: "Katta savdo va ulgurji uchun" },
      },
    },
    demo: {
      title: "Avval ko'rib chiqing",
      text: "Demo magazinda haqiqiy ma'lumotlarsiz barcha sahifalarni sinab ko'ring.",
      cta: "Demo versiyani ochish",
    },
    faq: {
      title: "Ko'p beriladigan savollar",
      items: [
        {
          q: "Sinov muddati tugasa nima bo'ladi?",
          a: "Ma'lumotlaringiz o'chmaydi. Magazin faqat ko'rish rejimiga o'tadi, to'lovdan keyin ish davom etadi.",
        },
        { q: "Telefonda ishlaydimi?", a: "Ha, brauzerda ishlaydi, kompyuter uchun alohida dastur ham bor." },
        { q: "Rus tilida ishlaydimi?", a: "Ha, interfeys o'zbek va rus tillarida." },
        { q: "Qaysi valyutalar bor?", a: "So'm, tenge, rubl, dollar va boshqalar. Valyutani sozlamalarda tanlaysiz." },
      ],
    },
    footer: { tagline: "Qarzlar. Hisob. Boshqaruv." },
  },
  ru: {
    nav: {
      features: "Возможности",
      audience: "Для кого",
      pricing: "Цены",
      demo: "Демо",
      login: "Войти",
      register: "Начать бесплатно",
    },
    hero: {
      badge: "Тетрадь долгов теперь в телефоне",
      title: "Ведите долги покупателей без тетради:",
      titleAccent: "точно и быстро",
      subtitle:
        "EasyDebt показывает в одном месте, кто сколько должен, кто когда заплатит и сколько вы сами должны поставщикам.",
      primary: "Попробовать 14 дней бесплатно",
      secondary: "Посмотреть демо",
      note: "Карта не нужна. Запуск за 2 минуты.",
      statLabels: ["дней бесплатно", "минуты на запуск", "валюты: UZS, KZT, RUB"],
      card: {
        title: "Общий долг",
        live: "Онлайн-учёт",
        overdue: "Просрочен",
        dueToday: "Платит сегодня",
        paid: "Оплачено",
        collected: "Собрано за месяц",
        collectedNote: "К прошлому месяцу",
        names: ["Алексей Петров", "Марина Соколова", "Игорь Смирнов"],
      },
    },
    audience: {
      title: "Для кого",
      subtitle: "Для любой торговли, где покупатели берут товар в долг.",
      items: [
        { title: "Продуктовые магазины", text: "Магазины у дома, минимаркеты и супермаркеты." },
        { title: "Оптовая торговля", text: "Учёт долгов и оплат постоянных покупателей." },
        { title: "Стройматериалы", text: "Крупные и долгие долги мастеров и бригад." },
        { title: "Аптеки и услуги", text: "Не теряйте мелкие, но многочисленные долги." },
      ],
    },
    features: {
      title: "Что умеет",
      subtitle: "Всё, что нужно для ежедневной работы, без лишнего.",
      items: [
        { title: "Должники и долги", text: "Долг, оплаты и история каждого покупателя на одной странице." },
        { title: "Оплата и чек", text: "Записывайте оплату наличными, Click или картой и печатайте чек." },
        { title: "Напоминания", text: "Вовремя узнавайте, кто и когда должен заплатить." },
        { title: "Рейтинг покупателей", text: "Кто платит вовремя, а кто задерживает: лимит и рейтинг." },
        { title: "Мои долги", text: "Ваши долги и оплаты поставщикам отдельно." },
        { title: "Отчёты и Excel", text: "Дневные и месячные отчёты, экспорт в Excel и PDF." },
        { title: "Ссылка для покупателя", text: "Покупатель сам видит свой долг по ссылке или QR." },
        { title: "Сотрудники и права", text: "Продавец делает только то, что вы разрешили." },
      ],
      visual: {
        debtorPaid: "65% оплачено",
        cash: "Наличные",
        card: "Карта",
        receipt: "Чек",
        reminder: "Напоминание",
        reminderText: "сегодня срок оплаты",
        rating: "Рейтинг",
        supplier: "Оптовая база",
        weekly: "Выручка за неделю",
        seller: "Продавец",
        permAdd: "Добавить долг",
        permDelete: "Удалить долг",
      },
    },
    pricing: {
      title: "Цены",
      subtitle: "На каждом тарифе 14 дней бесплатно. Тариф можно сменить в любой момент.",
      perMonth: "/ мес",
      shops: (n) => (n === null ? "Без лимита магазинов и филиалов" : n === 1 ? "1 магазин" : `До ${n} магазинов`),
      users: (n) => (n === null ? "Без лимита сотрудников" : `До ${n} сотрудников`),
      debtors: (n) => (n === null ? "Без лимита должников" : `До ${n.toLocaleString("ru-RU")} должников`),
      everything: "Все возможности",
      yearly: "При оплате за год 2 месяца бесплатно",
      cta: "Начать бесплатно",
      popular: "Популярный",
      currency: "Валюта",
      plans: {
        start: { name: "Старт", text: "Для одного небольшого магазина" },
        business: { name: "Бизнес", text: "Для магазина с несколькими продавцами" },
        pro: { name: "Про", text: "Для крупной и оптовой торговли" },
      },
    },
    demo: {
      title: "Сначала посмотрите",
      text: "В демо-магазине можно попробовать все страницы без реальных данных.",
      cta: "Открыть демо-версию",
    },
    faq: {
      title: "Частые вопросы",
      items: [
        {
          q: "Что будет, когда закончится пробный период?",
          a: "Данные не удаляются. Магазин переходит в режим просмотра, после оплаты работа продолжается.",
        },
        { q: "Работает на телефоне?", a: "Да, в браузере, а для компьютера есть отдельное приложение." },
        { q: "Есть узбекский язык?", a: "Да, интерфейс на узбекском и русском." },
        { q: "Какие валюты?", a: "Сум, тенге, рубль, доллар и другие. Валюта выбирается в настройках." },
      ],
    },
    footer: { tagline: "Долги. Учёт. Управление." },
  },
};
