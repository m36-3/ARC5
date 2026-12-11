/**
 * Project: Research Tracks Platform (منصة المسارات البحثية)
 * File: database.js
 * Role: Senior JavaScript Backend Engineer (Core Database Architecture)
 * Description: Enterprise-grade, asynchronous, Promise-based IndexedDB data engine.
 *              Implements secure CRUD workflows, in-memory caching, schema migrations,
 *              indexing optimizations, and data recovery resilience patterns.
 */

// ==========================================================================
// 1. DATA VALIDATION MATRIX UTILITIES
// ==========================================================================
const SchemaValidator = {
    user(data) {
        if (!data || typeof data !== 'object') throw new Error('بيانات المستخدم غير صالحة.');
        if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) throw new Error('صيغة البريد الإلكتروني غير صالحة.');
        if (!data.id || String(data.id).length !== 8) throw new Error('معرف المستخدم الفريد يجب أن يتكون من 8 أرقام.');
        if (!data.name || data.name.trim().length < 2) throw new Error('الاسم الكامل مطلوب.');
    },
    track(data) {
        if (!data || !data.id || !data.title) throw new Error('بيانات المسار البحثي غير مكتملة.');
    },
    project(data) {
        if (!data || !data.id || !data.userId || !data.title) throw new Error('بيانات المشروع غير صالحة أو مفقود معرف المستخدم.');
    },
    notification(data) {
        if (!data || !data.id || !data.userId || !data.message) throw new Error('بيانات الإشعار غير صالحة.');
    }
};

// ==========================================================================
// 2. DATABASE CONFIGURATION & SCHEMAS & SEED DATA
// ==========================================================================
const DB_NAME = 'ResearchTracksDB';
const DB_VERSION = 1;

const STORES = {
    users: { key: 'email', indexes: ['id'] },
    tracks: { key: 'id', indexes: ['category', 'keywords'] },
    projects: { key: 'id', indexes: ['userId'] },
    notifications: { key: 'id', indexes: ['userId', 'readStatus'] }
};

/* حسابات تجريبية جاهزة للحقن التلقائي.
   ثلاثة حسابات تمثّل الفئات المستهدفة للمنصة (طالب، باحث، تدريسي)
   إضافة إلى حساب المطوّر الأصلي. بيانات الدخول موثّقة في ملف
   «حسابات-التجربة.md» المرفق مع المشروع. */
const DEVS_SEED_DATA = [
    {
        id: "90817263",
        name: "مصطفى إبراهيم",
        email: "mm@gmail.com",
        phone: "07701234567",
        country: "IQ",
        university: "الجامعة التقنية الوسطى",
        researchInterest: "Edge AI & Organ Digital Twins",
        gender: "Male",
        salt: "30bda49816137704", passwordHash: "2f72d83e063eccc4d01c15f9b62a0a27d5bdb5e67fdb5145ed24543121b27fcf",
        avatar: "M",
        achievements: 5,
        publishedPapers: 2,
        projects: 3,
        notifications: 1,
        role: "Developer",
        timestamp: new Date().toISOString()
    },
    {
        id: "10002025",
        name: "زينب عبد الكريم",
        email: "student@arc.iq",
        phone: "07700000001",
        country: "IQ",
        university: "جامعة وارث الأنبياء - كلية الطب",
        researchInterest: "منهجية البحث العلمي ومهارات التعلم",
        gender: "Female",
        salt: "44ee79a7832f8ca3", passwordHash: "7feb866fdb6bef8a4da1d802808465196299aa010f132abadadf8a36d39f9e8a",
        avatar: "ز",
        accountType: "طالب",
        academicRank: "المرحلة الرابعة",
        achievements: 2,
        publishedPapers: 0,
        projects: 1,
        notifications: 2,
        role: "Student",
        timestamp: new Date().toISOString()
    },
    {
        id: "10002026",
        name: "حسين الجبوري",
        email: "researcher@arc.iq",
        phone: "07700000002",
        country: "IQ",
        university: "جامعة وارث الأنبياء - كلية الطب",
        researchInterest: "الدراسات السريرية والتحليل الإحصائي",
        gender: "Male",
        salt: "7336880c49fe4a8b", passwordHash: "8d2054fe05417ae689246c0b6d07241a3815c427a8c143f7a6357793307d726e",
        avatar: "ح",
        accountType: "باحث",
        academicRank: "باحث دراسات عليا",
        achievements: 6,
        publishedPapers: 3,
        projects: 4,
        notifications: 1,
        role: "Researcher",
        timestamp: new Date().toISOString()
    },
    {
        id: "10002027",
        name: "د. سارة الموسوي",
        email: "doctor@arc.iq",
        phone: "07700000003",
        country: "IQ",
        university: "جامعة وارث الأنبياء - كلية الطب",
        researchInterest: "الإشراف البحثي وأخلاقيات البحث العلمي",
        gender: "Female",
        salt: "9d55e91d3c175ed7", passwordHash: "25ceb27b5de7bb18bd38198292decca33a6a4382cc0506ff841a8001be7bcefa",
        avatar: "س",
        accountType: "تدريسي",
        academicRank: "أستاذ مساعد",
        achievements: 12,
        publishedPapers: 17,
        projects: 9,
        notifications: 4,
        role: "Faculty",
        timestamp: new Date().toISOString()
    },
    /* 20 حساب طالب فارغ: بلا اسم ولا بيانات، يملؤها الطالب بنفسه من «هويتي الأكاديمية».
       بياناتها في «حسابات-التجربة.md». */
    {
        id: "20000001",
        name: "",
        email: "student01@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "e976396396c6708e", passwordHash: "150f54bab66ff0f582dbb11d58df8e9e54fc5f0012108fb166809cb693f6be0f",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000002",
        name: "",
        email: "student02@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "019eeaefe51b914b", passwordHash: "18bbe534321be87ce389c403c357770ace8a0c55ceed3de819f1b7379f32f02b",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000003",
        name: "",
        email: "student03@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "fb0d36548acf85ad", passwordHash: "4901a5207739039dc354cce1c0f99684c55aed34735f3e1aff25cdbdbd53c04d",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000004",
        name: "",
        email: "student04@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "771165112d0a494e", passwordHash: "4a43d4a967614aa15569391bf0f0cf0d3d0c79f95ae019c7bf88e4b9878ffa5d",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000005",
        name: "",
        email: "student05@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "cdc07a466b351d23", passwordHash: "2b073f4e9f2de3ded12d292832a93d9dd0e955a703f3e8472b6ee7754333e505",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000006",
        name: "",
        email: "student06@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "1f72316a1a1fbc37", passwordHash: "0cbb4f82f527f7e347a01133d66b6840187a69e182fd7644801b519fd0378cc0",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000007",
        name: "",
        email: "student07@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "86b4ec4a6716547f", passwordHash: "9606551d00ac11c00da9fc12130ba5367f7d826de4761f6ce6ffea3b1003b158",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000008",
        name: "",
        email: "student08@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "f6853faac21718b9", passwordHash: "4d8a8165d1639e779dba5128f1189cb94c7aa286c7a479f4cf34543d45aaf405",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000009",
        name: "",
        email: "student09@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "6fea98c826753f2a", passwordHash: "04f14f7b727326096ad4a6fb5742f111ddc9202f38438866318179b5dad1d702",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000010",
        name: "",
        email: "student10@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "18641a5444df8c53", passwordHash: "a647da030f8ee70ccbfaa2b9695f053fef69ab7d4cdb7062a4bfe8caa14a8f2b",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000011",
        name: "",
        email: "student11@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "98dea502afbff620", passwordHash: "2a00428a11b4124033a69fc7b194c884fa503d452a38d8e0c0d96f2d594a1017",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000012",
        name: "",
        email: "student12@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "88f8eb6ec0b08064", passwordHash: "38a6883786713b70f71d2fe2a2e28242ef694b15d89ff36d115185e9bc828a4d",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000013",
        name: "",
        email: "student13@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "13848d852be71eaa", passwordHash: "3006ee937076fbedf51289431f5a26efa699cc9d2a71ad52db402af16f59c615",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000014",
        name: "",
        email: "student14@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "386229f4bc7a466d", passwordHash: "c53dde21c89beee0f4960963c1e793abef809ce10ccf714674b1e2664067c7c6",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000015",
        name: "",
        email: "student15@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "9b111c2be50780f8", passwordHash: "18b27e648b6b353fefe094deeb3375bc7f95a3c189d08f83f2f954a5c22ceadb",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000016",
        name: "",
        email: "student16@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "f7fadf7f1eac2647", passwordHash: "820f19694cea8298da931de7681ce01cd315aa93c67dfb18dead20c74ed96739",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000017",
        name: "",
        email: "student17@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "3d292471cc908288", passwordHash: "51e6afdbfa616f8b15b7701d62112a8d00ad2233d23eb6a6859e1f6a5abf974e",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000018",
        name: "",
        email: "student18@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "3c4223e28fd302b8", passwordHash: "71cdde930c7b2c2e146c13c465d11e4067dbb65a11e3a004d5294cb079afd940",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000019",
        name: "",
        email: "student19@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "e1c39b31a26ab609", passwordHash: "02ded55daa70574359a207f2bf9f038ec19b4a51e95d22f1d48255d9c513ac73",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    },
    {
        id: "20000020",
        name: "",
        email: "student20@arc.iq",
        phone: "",
        country: "IQ",
        university: "",
        researchInterest: "",
        gender: "",
        salt: "954fcf600b615355", passwordHash: "e0949613f83d06dd5affab1913318ff71baf90f3e0f80442a46851301db39c9d",
        avatar: "",
        achievements: 0,
        publishedPapers: 0,
        projects: 0,
        notifications: 0,
        role: "Student",
        blankAccount: true,
        timestamp: new Date().toISOString()
    }
];

// ==========================================================================
// 3. STORAGE CONNECTION MANAGER & CACHE ENGINE
// ==========================================================================
class DatabaseManager {
    constructor() {
        this.db = null;
        this.cache = new Map(); // In-memory performance cache tier
        this.seedPromise = null; // يمنع تكرار حقن البيانات عند الاتصالات المتزامنة
        this.connectPromise = null; // يمنع فتح أكثر من اتصال متوازٍ
    }

    /**
     * Connects to IndexedDB instance with transactional stability and auto-migration hooks.
     * @returns {Promise<IDBDatabase>}
     */
    async connect() {
        if (this.db) return this.db;
        // اتصال واحد مشترك: استدعاءات متزامنة من عدة سكربتات كانت تفتح
        // اتصالات متوازية وتتسبب بتعارض معاملات الكتابة.
        if (this.connectPromise) return this.connectPromise;

        this.connectPromise = new Promise((resolve, reject) => {
            try {
                const request = indexedDB.open(DB_NAME, DB_VERSION);

                request.onupgradeneeded = (event) => {
                    const db = event.target.result;
                    
                    Object.entries(STORES).forEach(([storeName, config]) => {
                        if (!db.objectStoreNames.contains(storeName)) {
                            const store = db.createObjectStore(storeName, { keyPath: config.key });
                            config.indexes.forEach(indexName => {
                                const multiEntry = indexName === 'keywords';
                                store.createIndex(indexName, indexName, { unique: indexName === 'id', multiEntry });
                            });
                        }
                    });
                };

                request.onsuccess = async (event) => {
                    this.db = event.target.result;
                    
                    this.db.onversionchange = () => {
                        this.db.close();
                        this.db = null;
                    };

                    // تشغيل نظام حقن البيانات التلقائي فور استقرار الاتصال وقبل الإرجاع
                    try {
                        await this.seedDatabaseIfEmpty();
                    } catch (seedError) {
                        console.error('فشل حقن حسابات التطوير الافتراضية:', seedError);
                    }

                    resolve(this.db);
                };

                request.onerror = () => {
                    this.handleCorruptedRecovery().then(resolve).catch(reject);
                };
            } catch (err) {
                reject(new Error(`فشل تهيئة قاعدة البيانات الأساسية: ${err.message}`));
            }
        }).catch((err) => {
            this.connectPromise = null; // السماح بإعادة المحاولة عند فشل الاتصال
            throw err;
        });

        return this.connectPromise;
    }

    /**
     * Checks if users store is empty and injects standard dev seeds.
     */
    /* تصحيح: كانت هذه الدالة تُستدعى مع كل اتصال، وتستخدم add() داخل معاملة
       جديدة قبل أن تُغلق معاملة العدّ. عند تشغيل أكثر من اتصال في نفس اللحظة
       (وهو ما يحدث فعلياً في الصفحات التي تحمّل أكثر من سكربت) يرى كلاهما
       المستودع فارغاً فيحاول كلاهما الإضافة، فيفشل الثاني بخطأ تعارض مفاتيح
       ويظهر "فشل حقن حسابات التطوير الافتراضية" في الطرفية عند كل تحميل.
       الحل: وعد واحد مشترك للحقن + استخدام put() بدل add() ليكون آمن التكرار
       + تمرير الخطأ الحقيقي بدل رسالة عامة. */
    async seedDatabaseIfEmpty() {
        if (this.seedPromise) return this.seedPromise;

        /* ملاحظة: كانت الدالة تحقن الحسابات فقط إذا كان المستودع فارغاً تماماً،
           فلا تصل الحسابات التجريبية الجديدة إلى من سبق أن فتح الموقع.
           صارت الآن تتحقق من كل حساب على حدة وتضيف الناقص فقط، دون المساس
           بأي حساب أنشأه المستخدم بنفسه. */
        this.seedPromise = new Promise((resolve, reject) => {
            let readTx, store, pending = DEVS_SEED_DATA.length;
            const missing = [];

            try {
                readTx = this.db.transaction('users', 'readonly');
                store = readTx.objectStore('users');
            } catch (err) {
                reject(err);
                return;
            }

            DEVS_SEED_DATA.forEach(user => {
                const req = store.get(user.email);
                req.onsuccess = () => {
                    if (!req.result) missing.push(user);
                    if (--pending === 0) writeMissing();
                };
                req.onerror = () => {
                    if (--pending === 0) writeMissing();
                };
            });

            const writeMissing = () => {
                if (missing.length === 0) {
                    resolve();
                    return;
                }

                console.log(`Database Engine: جاري إدخال ${missing.length} حساباً تجريبياً...`);

                try {
                    const writeTx = this.db.transaction('users', 'readwrite');
                    const writeStore = writeTx.objectStore('users');

                    missing.forEach(user => {
                        // put بدل add: لا يفشل إذا سبق إدخال السجل من اتصال متزامن
                        writeStore.put(user);
                        // وضع البيانات في الكاش مباشرة لرفع كفاءة الأداء اللحظي
                        this.cache.set(`user_email_${user.email.toLowerCase()}`, user);
                        this.cache.set(`user_id_${user.id}`, user);
                    });

                    writeTx.oncomplete = () => {
                        console.log('Database Engine: تم إدخال الحسابات التجريبية بنجاح.');
                        resolve();
                    };
                    writeTx.onerror = (event) => {
                        const reason = (event && event.target && event.target.error)
                            ? event.target.error.message
                            : 'سبب غير معروف';
                        reject(new Error('فشل معالجة معاملة كتابة الحسابات التجريبية: ' + reason));
                    };
                } catch (err) {
                    reject(err);
                }
            };
        }).catch((err) => {
            // السماح بإعادة المحاولة لاحقاً بدل تثبيت الفشل
            this.seedPromise = null;
            throw err;
        });

        return this.seedPromise;
    }

    /**
     * Re-instantiates and wipes corrupted index headers safely upon physical write failures.
     */
    async handleCorruptedRecovery() {
        console.warn('Database error or corruption detected. Initiating recovery safety routine...');
        return new Promise((resolve, reject) => {
            const deleteRequest = indexedDB.deleteDatabase(DB_NAME);
            deleteRequest.onsuccess = () => {
                this.cache.clear();
                this.db = null;
                this.connect().then(resolve).catch(reject);
            };
            deleteRequest.onerror = () => reject(new Error('فشل نظام التعافي التلقائي من معالجة تلف قاعدة البيانات.'));
        });
    }

    /**
     * Abstract Transaction helper providing modular pipeline execution contexts.
     */
    async getStore(storeName, mode = 'readonly') {
        const db = await this.connect();
        const transaction = db.transaction(storeName, mode);
        return transaction.objectStore(storeName);
    }
}

const DBInstance = new DatabaseManager();

// ==========================================================================
// 4. USERS CRUD OPERATIONS
// ==========================================================================
// ==========================================================================
// 4. USERS CRUD OPERATIONS (معدلة للإضافة اليدوية المباشرة)
// ==========================================================================
const UserCRUD = {
    // هذه الدالة للإضافة اليدوية المباشرة (بدون تحققات)
    async forceAddUser(userData) {
        const normalized = { ...userData, email: userData.email.toLowerCase().trim() };
        const store = await DBInstance.getStore('users', 'readwrite');
        
        return new Promise((resolve, reject) => {
            const request = store.put(normalized); // استخدام put لتجاوز أي تعارض
            request.onsuccess = () => {
                console.log(`Database Engine: تم حقن المستخدم ${normalized.email} يدوياً بنجاح.`);
                resolve(true);
            };
            request.onerror = () => reject(new Error('فشل الحقن اليدوي للبيانات.'));
        });
    },

    /* تصحيح جوهري: كان register.js يستدعي DatabaseEngine.createUser()
       بينما هذه الدالة غير موجودة إطلاقاً في المحرك، فيُرمى الخطأ
       ويُبتلع داخل try/catch ويظهر للمستخدم إشعار عام فقط — أي أن
       إنشاء أي حساب جديد كان مستحيلاً على المنصة.
       أُضيفت الدالة هنا مع التحقق من البنية ومنع تكرار البريد. */
    async createUser(userData) {
        SchemaValidator.user(userData);

        const normalized = { ...userData, email: userData.email.toLowerCase().trim() };
        // لا تُخزَّن كلمة المرور نصاً: تُحوَّل إلى ملح + تجزئة
        if (typeof normalized.password === 'string' && window.RPPrivacy) {
            normalized.salt = window.RPPrivacy.newSalt();
            normalized.passwordHash = await window.RPPrivacy.hashPassword(normalized.salt, normalized.password);
            delete normalized.password;
        }

        const existing = await UserCRUD.getUserByEmail(normalized.email);
        if (existing) {
            throw new Error('هذا البريد الإلكتروني مسجل بالفعل.');
        }

        const store = await DBInstance.getStore('users', 'readwrite');

        return new Promise((resolve, reject) => {
            const request = store.add(normalized);
            request.onsuccess = () => {
                DBInstance.cache.set(`user_email_${normalized.email}`, normalized);
                if (normalized.id) DBInstance.cache.set(`user_id_${normalized.id}`, normalized);
                console.log(`Database Engine: تم إنشاء حساب جديد (${normalized.email}).`);
                resolve(normalized);
            };
            request.onerror = () => {
                const err = request.error;
                if (err && err.name === 'ConstraintError') {
                    reject(new Error('هذا البريد الإلكتروني أو المعرّف مستخدم بالفعل.'));
                } else {
                    reject(new Error('فشل إنشاء الحساب في قاعدة البيانات المحلية.'));
                }
            };
        });
    },

    // الدوال الأصلية كما هي
    async updateUser(userData) {
        SchemaValidator.user(userData);
        const normalized = { ...userData, email: userData.email.toLowerCase().trim() };
        const store = await DBInstance.getStore('users', 'readwrite');
        return new Promise((resolve, reject) => {
            const request = store.put(normalized);
            request.onsuccess = () => {
                DBInstance.cache.delete(`user_email_${normalized.email}`);
                DBInstance.cache.delete(`user_id_${normalized.id}`);
                resolve(true);
            };
            request.onerror = () => reject(new Error('فشل تحديث بيانات الملف الشخصي.'));
        });
    },

    async getUserByEmail(email) {
        if (!email) return null;
        const cleanEmail = email.toLowerCase().trim();
        if (DBInstance.cache.has(`user_email_${cleanEmail}`)) return DBInstance.cache.get(`user_email_${cleanEmail}`);
        const store = await DBInstance.getStore('users', 'readonly');
        return new Promise((resolve) => {
            const request = store.get(cleanEmail);
            request.onsuccess = () => {
                const data = request.result || null;
                if (data) {
                    DBInstance.cache.set(`user_email_${cleanEmail}`, data);
                    DBInstance.cache.set(`user_id_${data.id}`, data);
                }
                resolve(data);
            };
            request.onerror = () => resolve(null);
        });
    }
};

// ==========================================================================
// 5. RESEARCH TRACKS ENGINE INTERFACES
// ==========================================================================
const TrackCRUD = {
    async addTrack(trackData) {
        SchemaValidator.track(trackData);
        const store = await DBInstance.getStore('tracks', 'readwrite');
        return new Promise((resolve, reject) => {
            const request = store.add(trackData);
            request.onsuccess = () => resolve(trackData);
            request.onerror = () => reject(new Error('فشل إضافة المسار البحثي لقاعدة البيانات.'));
        });
    },

    async getAllTracks() {
        const store = await DBInstance.getStore('tracks', 'readonly');
        return new Promise((resolve, reject) => {
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(new Error('فشل جلب قائمة المسارات البحثية المتوفرة.'));
        });
    },

    async searchTracks(queryStr) {
        if (!queryStr || typeof queryStr !== 'string') return [];
        const cleanQuery = queryStr.toLowerCase().trim();
        const allTracks = await this.getAllTracks();

        return allTracks.filter(track => 
            track.title.toLowerCase().includes(cleanQuery) || 
            (track.description && track.description.toLowerCase().includes(cleanQuery))
        );
    },

    async filterTracks(category) {
        if (!category) return this.getAllTracks();
        const store = await DBInstance.getStore('tracks', 'readonly');
        const index = store.index('category');
        return new Promise((resolve, reject) => {
            const request = index.getAll(category);
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(new Error('فشل تطبيق معالجة الفرز على التصنيفات البحثية.'));
        });
    }
};

// ==========================================================================
// 6. PROJECTS OPERATIONS SUBSYSTEM
// ==========================================================================
const ProjectCRUD = {
    async createProject(projectData) {
        SchemaValidator.project(projectData);
        const store = await DBInstance.getStore('projects', 'readwrite');
        return new Promise((resolve, reject) => {
            const request = store.add(projectData);
            request.onsuccess = () => resolve(projectData);
            request.onerror = () => reject(new Error('فشل إضافة السجل الفني للمشروع البحثي الجديد.'));
        });
    },

    async updateProject(projectData) {
        SchemaValidator.project(projectData);
        const store = await DBInstance.getStore('projects', 'readwrite');
        return new Promise((resolve, reject) => {
            const request = store.put(projectData);
            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(new Error('فشل تعديل سجل تتبع تحديثات المشروع.'));
        });
    },

    async getUserProjects(userId) {
        if (!userId) return [];
        const store = await DBInstance.getStore('projects', 'readonly');
        const index = store.index('userId');
        return new Promise((resolve, reject) => {
            const request = index.getAll(String(userId));
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(new Error('فشل جلب السجل الفني لمشاريع الباحث.'));
        });
    }
};

// ==========================================================================
// 7. NOTIFICATIONS REAL-TIME NOTIFIER LAYER
// ==========================================================================
const NotificationCRUD = {
    async addNotification(notificationData) {
        SchemaValidator.notification(notificationData);
        const record = { ...notificationData, readStatus: notificationData.readStatus || 0 };
        const store = await DBInstance.getStore('notifications', 'readwrite');
        return new Promise((resolve, reject) => {
            const request = store.add(record);
            request.onsuccess = () => resolve(record);
            request.onerror = () => reject(new Error('فشل جدولة إرسال الإشعار لملف المستخدم المعني.'));
        });
    },

    async getUserNotifications(userId) {
        if (!userId) return [];
        const store = await DBInstance.getStore('notifications', 'readonly');
        const index = store.index('userId');
        return new Promise((resolve, reject) => {
            const request = index.getAll(String(userId));
            request.onsuccess = () => {
                const list = request.result || [];
                resolve(list.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)));
            };
            request.onerror = () => reject(new Error('فشل مزامنة جلب إشعارات حساب المستخدم من النظام.'));
        });
    },

    async markAsRead(notificationId) {
        if (!notificationId) throw new Error('معرف الإشعار مطلوب.');
        const store = await DBInstance.getStore('notifications', 'readwrite');
        
        return new Promise((resolve, reject) => {
            const getReq = store.get(notificationId);
            getReq.onsuccess = () => {
                const item = getReq.result;
                if (!item) { reject(new Error('مستند الإشعار غير موجود.')); return; }
                
                item.readStatus = 1;
                const putReq = store.put(item);
                putReq.onsuccess = () => resolve(true);
                putReq.onerror = () => reject(new Error('فشل تعديل حالة قراءة الإشعار المستهدف.'));
            };
            getReq.onerror = () => reject(new Error('فشل قراءة سجل الإشعار من الذاكرة المخزنة.'));
        });
    }
};

// ==========================================================================
// 8. BATCH PIPELINE TRANSACTION SYSTEM PROFILES
// ==========================================================================
const BatchOperations = {
    async executeBulkPut(storeName, dataArray) {
        if (!Array.isArray(dataArray) || dataArray.length === 0) return false;
        const store = await DBInstance.getStore(storeName, 'readwrite');

        return new Promise((resolve, reject) => {
            dataArray.forEach((item) => {
                store.put(item);
            });
            store.transaction.oncomplete = () => {
                if (storeName === 'users') DBInstance.cache.clear();
                resolve(true);
            };
            store.transaction.onerror = () => reject(new Error(`فشل إتمام معالجة الحزمة على المستودع المستهدف: ${storeName}`));
        });
    }
};

// ==========================================================================
// 9. MODULE EXPORTS ARCHITECTURE EXPOSURES
// ==========================================================================
// نقوم بتعريفه كـ متغير عادي بدون export ربطاً بـ window
const DatabaseEngine = {
    connectionManager: DBInstance,
    ...UserCRUD,
    ...TrackCRUD,
    ...ProjectCRUD,
    ...NotificationCRUD,
    ...BatchOperations
};

// جعل المحرك متاحاً عالمياً لكل الملفات الأخرى
window.DatabaseEngine = DatabaseEngine;





const list = [
    { id: "90817290", name: "بلال صلاح علي", email: "bilal.salah@example.com", phone: "N/A", country: "IQ", university: "الأشعة", researchInterest: "عادي", gender: "Male", salt: "a201f5354570492a", passwordHash: "42800e4396b441d4ca4faae908dd54d94e7bfef2696a794fa3202fe24a8e66e0", avatar: "B", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817291", name: "إستبرق حسين سعدون", email: "istabraq.hussein@example.com", phone: "N/A", country: "IQ", university: "علوم الحاسوب", researchInterest: "مبتدئ", gender: "Female", salt: "5a739f0bf882c313", passwordHash: "b774c42dae5adc6907ad862a420437fe05c73345e70081f6f02d62df365e3ce5", avatar: "I", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817292", name: "غدير رحيم", email: "ghadeer.raheem@example.com", phone: "N/A", country: "IQ", university: "سادس علمي", researchInterest: "N/A", gender: "Female", salt: "6723e01c90100028", passwordHash: "7a8d23711a22a96b8579877fb12f8afae12c93de9ee26d4ec5c574ed5a8240d6", avatar: "G", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817293", name: "آية باسم فاضل", email: "aya.basim@example.com", phone: "N/A", country: "IQ", university: "الطب العام", researchInterest: "مبتدئ", gender: "Female", salt: "bfbfb305be3580fb", passwordHash: "992c6804cb7b11f0e0d22324e7646cdf5c5d7e2f109384b93899231661dce983", avatar: "A", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817294", name: "فاطمة علي محمد", email: "fatima.ali@example.com", phone: "N/A", country: "IQ", university: "الهندسة المعمارية", researchInterest: "مبتدئ", gender: "Female", salt: "0f18260928a00745", passwordHash: "52065a03586023a65211b36e453206c502fe244c9a7a51425e889f05ed666bd9", avatar: "F", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817295", name: "بنين خليل", email: "banin.khalil@example.com", phone: "N/A", country: "IQ", university: "المختبرات الطبية", researchInterest: "N/A", gender: "Female", salt: "26f4a500e17fd4a9", passwordHash: "7f73c0352df2851fb9beea290143fab0a1839ae5cd6c6d07c3f99a18b43689fd", avatar: "B", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817296", name: "ريتا بشار جميل", email: "rita.bashar@example.com", phone: "N/A", country: "IQ", university: "طب الأسنان", researchInterest: "متوسط", gender: "Female", salt: "1b69e45ffb869872", passwordHash: "9a054e342985145b77c8b65b649309ec257e566279a1e0190f5139181198f6ca", avatar: "R", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817297", name: "أنفال علي حسين", email: "anfal.ali@example.com", phone: "N/A", country: "IQ", university: "المختبرات الطبية", researchInterest: "مبتدئ", gender: "Female", salt: "00e47445a1f56412", passwordHash: "b0929b7656e552c76fdc34d542d8a4b52be752bc750ced308a19849d51e31f7c", avatar: "A", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817298", name: "فاطمة هاشم حسين", email: "fatima.hashim@example.com", phone: "N/A", country: "IQ", university: "علوم الكيمياء", researchInterest: "N/A", gender: "Female", salt: "dae49c1fe8c4672c", passwordHash: "4fa95397a639ecf0f7062e130ba4d9f864b17bbb40ecb92664f22955e195af78", avatar: "F", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817299", name: "جعفر علي كاظم", email: "jaafar.ali@example.com", phone: "N/A", country: "IQ", university: "الصيدلة", researchInterest: "متوسط", gender: "Male", salt: "73332986d2be0254", passwordHash: "e1bf03c489d6373fda548168ec0437b4358c71eef0b40e0d9c2ce7bb4be7aa2c", avatar: "J", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817300", name: "عادل عمار عادل", email: "adel.ammar@example.com", phone: "N/A", country: "IQ", university: "تقنيات المختبرات الطبية", researchInterest: "مبتدئ إلى متوسط", gender: "Male", salt: "af70842dd8d89c82", passwordHash: "632cc79ef7b92ad78000a847c9be0df0bd089fb9b81dc631d67f2e3a51d71ba0", avatar: "A", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817301", name: "تولين محمد", email: "tulin.mohammed@example.com", phone: "N/A", country: "IQ", university: "خامس علمي", researchInterest: "N/A", gender: "Female", salt: "a3433bbea645ba4f", passwordHash: "ebe160635d18268d665c829721ffa54abe758d6ca315285fa39c87847e9bc8df", avatar: "T", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817302", name: "إيمان مشعان صبر", email: "iman.mashan@example.com", phone: "N/A", country: "IQ", university: "تقنيات الأشعة", researchInterest: "مبتدئ", gender: "Female", salt: "ad0e7885d08cf121", passwordHash: "3d6b6dd904fdcb69bb44058672e99526fcb41f14334f8fc86ac5c3269929f2a5", avatar: "I", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817303", name: "نورا شوقي لويس", email: "nora.shouqi@example.com", phone: "N/A", country: "IQ", university: "التخدير", researchInterest: "جيد إلى جيد جدًا", gender: "Female", salt: "aaca1af5df81da49", passwordHash: "0dfba3c9c6410e14e7fa5f102401532461d4c228f0fa3ebbd7e2a618af39f40d", avatar: "N", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817304", name: "فاطمة ميثم عودة", email: "fatima.mytham@example.com", phone: "N/A", country: "IQ", university: "علوم الفيزياء", researchInterest: "N/A", gender: "Female", salt: "f56c9aa235f3b4f2", passwordHash: "ee52f5593586e3d4fa58f504690fb9afd1831b4be4dcb92ce92340673715de49", avatar: "F", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817305", name: "جنات ثامر خليل", email: "janat.thamer@example.com", phone: "N/A", country: "IQ", university: "خامس علمي", researchInterest: "مبتدئ", gender: "Female", salt: "049716c3d1573e88", passwordHash: "0b1ae8d58a4a73956353cc02ebdb47914f081decea8ed42bfc313a4ef22d41ce", avatar: "J", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817306", name: "زينب عبدالله", email: "zainab.abdullah@example.com", phone: "N/A", country: "IQ", university: "الطب", researchInterest: "متوسط", gender: "Female", salt: "682268d2db4aa51e", passwordHash: "42d9568f61f3b5d8bd5a379a9cef5415b388c35ea24709cc5555fab9a27aa255", avatar: "Z", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817307", name: "مصطفى إبراهيم حسن", email: "mustafa.ibrahim.h@example.com", phone: "N/A", country: "IQ", university: "تقنيات تخدير وعناية مركزة", researchInterest: "N/A", gender: "Male", salt: "73c303b605b360de", passwordHash: "d394c9725e414a29a5dc295552738f6bc0f6c9d23f2a3f3af7994d8bb5645c45", avatar: "M", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817308", name: "نبأ نبيل عبود", email: "naba.nabil@example.com", phone: "N/A", country: "IQ", university: "التخدير", researchInterest: "مبتدئ", gender: "Female", salt: "de066b49751295e6", passwordHash: "a196cf1d44ab091a5d287d2fe0e7b3d9153d63c289685c04ff801b52bd1024f2", avatar: "N", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817309", name: "تبارك محمد", email: "tabarak.mohammed@example.com", phone: "N/A", country: "IQ", university: "التمريض (فرع الإسعاف)", researchInterest: "جيد", gender: "Female", salt: "f435dd2af7edaf66", passwordHash: "6e406e683c5ab75ddfdbb24ef0aee89406784592437930c26594adceecc9cbe6", avatar: "T", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817310", name: "نرجس امير مالك", email: "narjis.amir@example.com", phone: "N/A", country: "IQ", university: "رابع علمي", researchInterest: "N/A", gender: "Female", salt: "ba3f4bc4c66defb3", passwordHash: "7593887fac4dd7839d6ea86e5963839716f987de059a7e8b54fc0ecc2f4a0210", avatar: "N", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817311", name: "زهراء ضياء", email: "zahraa.diaa@example.com", phone: "N/A", country: "IQ", university: "سادس مهني", researchInterest: "مبتدئ", gender: "Female", salt: "1620cb4f73cd7110", passwordHash: "157fea25b884cbea678af8197e9af3b86a0a700ef2ef7cae0f2f8721e1c80c09", avatar: "Z", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817312", name: "ريم راكان", email: "reem.rakan@example.com", phone: "N/A", country: "IQ", university: "المختبرات الطبية", researchInterest: "متوسط", gender: "Female", salt: "d5629e3f52be5efa", passwordHash: "dde61c9d2ebb6b0f241532508c3407ea2ee203dbf05223138bb67bf86b84afd9", avatar: "R", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() },
    { id: "90817313", name: "فرقان", email: "furqan@example.com", phone: "N/A", country: "IQ", university: "طب عام", researchInterest: "N/A", gender: "Female", salt: "1c22c3cefb7b86a0", passwordHash: "76598cc71d4b1cadcce669a2d50fafc0db8934e3a64daeba209420d226e094a8", avatar: "F", achievements: 0, publishedPapers: 0, projects: 0, notifications: 0, role: "User", timestamp: new Date().toISOString() }
];

list.forEach(u => DatabaseEngine.forceAddUser(u));
console.log("تمت الإضافة!");