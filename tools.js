/* ==========================================================================
   محرك صفحة الأدوات المساعدة والتصفية الذكية - منصة المسارات البحثية
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    
    // ==========================================
    // 1. نظام تشغيل القوائم المنسدلة لليوتيوب داخل الكروت
    // ==========================================
    const dropdownTriggers = document.querySelectorAll('.dropdown-trigger-btn');

    dropdownTriggers.forEach(trigger => {
        trigger.addEventListener('click', (e) => {
            // منع أي تداخل برمي محتمل
            e.stopPropagation();
            
            const dropdownWrapper = trigger.parentElement;
            const contentList = dropdownWrapper.querySelector('.dropdown-content-list');
            
            // التحقق من حالة القائمة الحالية (مفتوحة أم مغلقة)
            const isOpen = contentList.style.display === 'block';
            
            // إغلاق أي قائمة منسدلة أخرى مفتوحة في الصفحة لإعطاء تجربة مستخدم نظيفة
            document.querySelectorAll('.dropdown-content-list').forEach(list => {
                list.style.display = 'none';
            });
            document.querySelectorAll('.dropdown-trigger-btn').forEach(btn => {
                btn.classList.remove('is-active');
            });

            // إذا كانت مغلقة، قم بفتحها
            if (!isOpen) {
                contentList.style.display = 'block';
                trigger.classList.add('is-active');
            }
        });
    });


    // ==========================================
    // 1-ب. قائمة البدائل (روابط حقيقية لكل أداة) + أيقونة احتياطية للشعار
    // ==========================================
    document.querySelectorAll('.btn-alternatives').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const list = btn.closest('.tool-card-main').querySelector('.alt-list');
            if (!list) return;
            const open = list.style.display === 'block';
            document.querySelectorAll('.dropdown-content-list').forEach((l) => { l.style.display = 'none'; });
            document.querySelectorAll('.dropdown-trigger-btn').forEach((b) => b.classList.remove('is-active'));
            document.querySelectorAll('.btn-alternatives').forEach((b) => { b.classList.remove('is-active'); b.setAttribute('aria-expanded', 'false'); });
            if (!open) { list.style.display = 'block'; btn.classList.add('is-active'); btn.setAttribute('aria-expanded', 'true'); }
        });
    });
    document.querySelectorAll('.tool-icon-wrapper img[data-fallback]').forEach((img) => {
        const swap = () => {
            const i = document.createElement('i');
            i.className = 'fas ' + img.getAttribute('data-fallback') + ' icon-fallback';
            i.setAttribute('aria-hidden', 'true');
            img.replaceWith(i);
        };
        img.addEventListener('error', swap);
        if (img.complete && img.naturalWidth === 0) swap();
    });

    // إغلاق القوائم المنسدلة تلقائياً إذا ضغط المستخدم في أي مكان فارغ بالصفحة
    document.addEventListener('click', () => {
        document.querySelectorAll('.dropdown-content-list').forEach(list => {
            list.style.display = 'none';
        });
        document.querySelectorAll('.dropdown-trigger-btn').forEach(btn => {
            btn.classList.remove('is-active');
        });
        document.querySelectorAll('.btn-alternatives').forEach(b => b.classList.remove('is-active'));
    });


    // ==========================================
    // 2. التصفية الموحّدة: التصنيف + البحث النصي معاً
    //    (التبويبات كانت تعمل وحدها؛ أُعيد بناؤها لتتكامل مع حقل البحث
    //     دون تغيير شكل الصفحة أو ترتيب بطاقاتها)
    // ==========================================
    const tabButtons = document.querySelectorAll('.tab-btn');
    const toolCards  = Array.from(document.querySelectorAll('.tool-card'));
    const searchInput = document.getElementById('tools-search-input');
    const clearBtn    = document.getElementById('tools-search-clear');
    const noResults   = document.getElementById('tools-no-results');
    const countEl     = document.getElementById('tools-search-count');

    // اسم كل تصنيف بالعربية، مأخوذ من أزرار التبويب نفسها
    const categoryLabels = {};
    tabButtons.forEach((b) => {
        const key = b.getAttribute('data-filter');
        if (key && key !== 'all') categoryLabels[key] = b.textContent.trim();
    });

    // تطبيع النص العربي: توحيد الألف والهاء والياء وإسقاط التشكيل،
    // حتى يجد المستخدم «الاحصاء» و«الإحصاء» و«احصائي» بالنتيجة نفسها.
    function normalize(txt) {
        return (txt || '')
            .toLowerCase()
            .replace(/[\u064B-\u0652\u0670]/g, '')
            .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
            .replace(/\u0649/g, '\u064A')
            .replace(/\u0624/g, '\u0648')
            .replace(/\u0626/g, '\u064A')
            .replace(/\u0621/g, '')
            .replace(/\u0629/g, '\u0647')
            .replace(/\u0640/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    // فهرس البحث: الاسم + الوصف + الشارة + اسم التصنيف + عناوين الفيديوهات
    toolCards.forEach((card) => {
        const parts = [
            card.querySelector('.tool-title')?.textContent,
            card.querySelector('.tool-description')?.textContent,
            card.querySelector('.badge')?.textContent,
            categoryLabels[card.getAttribute('data-category')],
            card.getAttribute('data-category'),
            card.getAttribute('data-keywords'),
            Array.from(card.querySelectorAll('.alt-list a')).map((a) => a.textContent).join(' '),
            Array.from(card.querySelectorAll('.dropdown-item-link'))
                 .map((a) => a.textContent).join(' ')
        ];
        card.dataset.searchIndex = normalize(parts.filter(Boolean).join(' '));
    });

    let activeCategory = 'all';

    function applyFilters() {
        const query = normalize(searchInput ? searchInput.value : '');
        const words = query ? query.split(' ').filter(Boolean) : [];
        let shown = 0;

        toolCards.forEach((card) => {
            const inCategory = activeCategory === 'all' ||
                               card.getAttribute('data-category') === activeCategory;
            const index = card.dataset.searchIndex || '';
            const matches = words.every((w) => index.includes(w));

            if (inCategory && matches) {
                card.style.display = 'flex';
                shown++;
            } else {
                card.style.display = 'none';
            }
        });

        if (noResults) noResults.hidden = shown !== 0;
        if (clearBtn)  clearBtn.hidden  = !query;

        if (countEl) {
            if (!query && activeCategory === 'all') {
                countEl.textContent = '';
            } else if (shown === 0) {
                countEl.textContent = '';
            } else {
                countEl.textContent = shown === 1
                    ? 'نتيجة واحدة'
                    : (shown === 2 ? 'نتيجتان' : shown + ' نتائج');
            }
        }
    }

    tabButtons.forEach((button) => {
        button.addEventListener('click', () => {
            tabButtons.forEach((btn) => btn.classList.remove('active'));
            button.classList.add('active');
            activeCategory = button.getAttribute('data-filter');
            applyFilters();
        });
    });

    if (searchInput) {
        searchInput.addEventListener('input', applyFilters);
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') { searchInput.value = ''; applyFilters(); }
        });
    }
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            searchInput.value = '';
            searchInput.focus();
            applyFilters();
        });
    }

    applyFilters();

});