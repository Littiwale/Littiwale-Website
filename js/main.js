window.ADMIN_SERVER_ORIGIN = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:5001'
    : 'https://admin.littiwale.co.in';

window.ADMIN_API_BASE_URL = `${window.ADMIN_SERVER_ORIGIN}/api`;

window.escapeOrderItemName = function (value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
};

window.isMobileWhatsAppClient = function () {
    const ua = navigator.userAgent || '';
    const coarseTouch = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua) || (coarseTouch && navigator.maxTouchPoints > 0 && window.innerWidth <= 900);
};

window.buildWhatsAppUrl = function (phone, message = '') {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return '';
    const targetPhone = digits.length === 10 ? `91${digits}` : digits;
    const encoded = message ? encodeURIComponent(message) : '';
    if (window.isMobileWhatsAppClient()) {
        return encoded ? `https://wa.me/${targetPhone}?text=${encoded}` : `https://wa.me/${targetPhone}`;
    }
    return encoded
        ? `https://web.whatsapp.com/send?phone=${targetPhone}&text=${encoded}`
        : `https://web.whatsapp.com/send?phone=${targetPhone}`;
};

// Rewrite pre-filled wa.me links on desktop browsers right before navigation so UTF-8 emojis stay intact in WhatsApp Web.
document.addEventListener('click', (event) => {
    const link = event.target && event.target.closest ? event.target.closest('a[href*="wa.me/"]') : null;
    if (!link || window.isMobileWhatsAppClient()) return;
    try {
        const parsed = new URL(link.href, window.location.href);
        if (!/^(www\.)?wa\.me$/i.test(parsed.hostname)) return;
        const phone = parsed.pathname.replace(/\D/g, '');
        if (!phone) return;
        const text = parsed.searchParams.get('text') || '';
        const encoded = text ? encodeURIComponent(text) : '';
        link.href = encoded
            ? `https://web.whatsapp.com/send?phone=${phone}&text=${encoded}`
            : `https://web.whatsapp.com/send?phone=${phone}`;
    } catch (e) {}
}, true);

document.addEventListener('DOMContentLoaded', () => {
    window.addEventListener("error", (e) => console.error("Global Error:", e.message));

    // ============================================================
    // CUSTOM POPUP SYSTEM — replaces native alert() & confirm()
    // ============================================================
    (function injectCustomPopupSystem() {
        if (document.getElementById('lw-popup-overlay')) return;

        const style = document.createElement('style');
        style.textContent = `
            #lw-popup-overlay {
                position: fixed; inset: 0;
                background: rgba(0,0,0,0.75);
                backdrop-filter: blur(10px);
                -webkit-backdrop-filter: blur(10px);
                z-index: 999999;
                display: flex; align-items: center; justify-content: center;
                padding: 20px; box-sizing: border-box;
                opacity: 0; visibility: hidden;
                transition: opacity 0.25s, visibility 0.25s;
            }
            #lw-popup-overlay.lw-show { opacity: 1; visibility: visible; }
            #lw-popup-box {
                background: #1a1d26;
                border: 1px solid rgba(255,255,255,0.12);
                border-radius: 20px;
                padding: 28px 24px 22px;
                width: 100%; max-width: 420px;
                box-shadow: 0 24px 64px rgba(0,0,0,0.9);
                transform: scale(0.92);
                transition: transform 0.25s cubic-bezier(.175,.885,.32,1.275);
                text-align: center;
            }
            #lw-popup-overlay.lw-show #lw-popup-box { transform: scale(1); }
            #lw-popup-icon { font-size: 2.5rem; margin-bottom: 12px; line-height: 1; }
            #lw-popup-title {
                font-size: 1.15rem; font-weight: 800;
                color: #ffffff; margin-bottom: 8px;
                font-family: 'Outfit', sans-serif;
            }
            #lw-popup-msg {
                font-size: 0.9rem; color: #94a3b8;
                line-height: 1.55; margin-bottom: 20px;
                white-space: pre-line;
            }
            #lw-popup-btns { display: flex; gap: 10px; justify-content: center; }
            .lw-popup-btn {
                flex: 1; padding: 11px 16px; border-radius: 12px;
                font-size: 0.9rem; font-weight: 700; cursor: pointer;
                border: none; transition: all 0.18s; max-width: 160px;
            }
            .lw-popup-btn-ok {
                background: #f59e0b; color: #000;
                box-shadow: 0 4px 14px rgba(245,158,11,0.35);
            }
            .lw-popup-btn-ok:hover { background: #fbbf24; }
            .lw-popup-btn-ok.danger { background: #ef4444; color:#fff; box-shadow: 0 4px 14px rgba(239,68,68,0.35); }
            .lw-popup-btn-ok.success { background: #22c55e; color:#000; box-shadow: 0 4px 14px rgba(34,197,94,0.35); }
            .lw-popup-btn-cancel {
                background: rgba(255,255,255,0.08); color: #cbd5e1;
                border: 1px solid rgba(255,255,255,0.12);
            }
            .lw-popup-btn-cancel:hover { background: rgba(255,255,255,0.14); }
        `;
        document.head.appendChild(style);

        const html = `
            <div id="lw-popup-overlay">
                <div id="lw-popup-box">
                    <div id="lw-popup-icon">⚠️</div>
                    <div id="lw-popup-title">Notice</div>
                    <div id="lw-popup-msg"></div>
                    <div id="lw-popup-btns">
                        <button class="lw-popup-btn lw-popup-btn-cancel" id="lw-popup-cancel">Cancel</button>
                        <button class="lw-popup-btn lw-popup-btn-ok" id="lw-popup-ok">OK</button>
                    </div>
                </div>
            </div>`;
        document.body.insertAdjacentHTML('beforeend', html);
    })();

    /**
     * showAlert(msg, {title, icon, btnText, type})
     * type: 'warning' | 'error' | 'success' | 'info'
     */
    window.showAlert = function (msg, opts = {}) {
        return new Promise(resolve => {
            const overlay = document.getElementById('lw-popup-overlay');
            const box = document.getElementById('lw-popup-box');
            const iconEl = document.getElementById('lw-popup-icon');
            const titleEl = document.getElementById('lw-popup-title');
            const msgEl = document.getElementById('lw-popup-msg');
            const okBtn = document.getElementById('lw-popup-ok');
            const cancelBtn = document.getElementById('lw-popup-cancel');

            const typeMap = {
                warning: { icon: '⚠️', title: 'Warning', cls: '' },
                error: { icon: '❌', title: 'Error', cls: 'danger' },
                success: { icon: '✅', title: 'Success', cls: 'success' },
                info: { icon: 'ℹ️', title: 'Notice', cls: '' },
            };
            const t = typeMap[opts.type] || typeMap.warning;

            iconEl.textContent = opts.icon || t.icon;
            titleEl.textContent = opts.title || t.title;
            msgEl.textContent = msg;

            okBtn.textContent = opts.btnText || 'OK';
            okBtn.className = `lw-popup-btn lw-popup-btn-ok ${t.cls}`;
            cancelBtn.style.display = 'none';

            overlay.classList.add('lw-show');
            const close = () => { overlay.classList.remove('lw-show'); resolve(true); };
            okBtn.onclick = close;
            overlay.onclick = (e) => { if (e.target === overlay) close(); };
        });
    };

    /**
     * showConfirm(msg, {title, icon, okText, cancelText, type})
     * Returns Promise<boolean>
     */
    window.showConfirm = function (msg, opts = {}) {
        return new Promise(resolve => {
            const overlay = document.getElementById('lw-popup-overlay');
            const iconEl = document.getElementById('lw-popup-icon');
            const titleEl = document.getElementById('lw-popup-title');
            const msgEl = document.getElementById('lw-popup-msg');
            const okBtn = document.getElementById('lw-popup-ok');
            const cancelBtn = document.getElementById('lw-popup-cancel');

            iconEl.textContent = opts.icon || '❓';
            titleEl.textContent = opts.title || 'Confirm';
            msgEl.textContent = msg;

            okBtn.textContent = opts.okText || 'Yes';
            okBtn.className = `lw-popup-btn lw-popup-btn-ok ${opts.type === 'danger' ? 'danger' : ''}`;
            cancelBtn.style.display = 'flex';
            cancelBtn.textContent = opts.cancelText || 'Cancel';

            overlay.classList.add('lw-show');
            const close = (val) => { overlay.classList.remove('lw-show'); resolve(val); };
            okBtn.onclick = () => close(true);
            cancelBtn.onclick = () => close(false);
            overlay.onclick = (e) => { if (e.target === overlay) close(false); };
        });
    };

    // --- Mobile Navigation Toggle ---
    const mobileToggle = document.querySelector('.mobile-toggle');
    const navLinks = document.querySelector('.nav-links');

    if (mobileToggle) {
        mobileToggle.addEventListener('click', () => {
            navLinks.classList.toggle('active');
        });
    }

    // Close mobile menu on link click
    document.querySelectorAll('.nav-links a').forEach(link => {
        link.addEventListener('click', () => {
            if (window.innerWidth <= 768) {
                navLinks.classList.remove('active');
            }
        });
    });

    // --- Set Current Year in Footer ---
    const yearSpan = document.getElementById('year');
    if (yearSpan) {
        yearSpan.textContent = new Date().getFullYear();
    }

    // --- Menu Rendering & Filtering ---
    let menuData = [];
    let isMenuDataLoaded = false;
    let menuImageMap = {};
    const menuGrid = document.getElementById('menu-grid');
    const categoryFilters = document.getElementById('category-filters');
    // Default bundled image map (100% verified dish images from /images/menu/Full Menu/)
    const DEFAULT_IMAGE_MAP = {
        "aaj diet bhool ja": "images/menu/Craziest Deal Menu/aaj-diet-bhool-ja.webp",
        "tera jo mann wo khila de": "images/menu/Craziest Deal Menu/tera-jo-mann-wo-khila-de.webp",
        "tera jo mann khila de": "images/menu/Craziest Deal Menu/tera-jo-mann-wo-khila-de.webp",
        "pet bhar combo": "images/menu/Craziest Deal Menu/pet-bhar-combo.webp",
        "kuch bhi khila de": "images/menu/Craziest Deal Menu/kuch-bhi-khila-de.webp",
        "bhook lagi hai boss": "images/menu/Craziest Deal Menu/bhook-lagi-hai-boss.webp",
        "mumbai street vada pav": "images/menu/Full Menu/Star Special/vadapav.webp",
        "mumbai street style vada pav": "images/menu/Full Menu/Star Special/vadapav.webp",
        "authentic bihari litti chokha": "images/menu/Full Menu/Star Special/littichokha.webp",
        "desi delight chick-a-litti": "images/menu/Full Menu/Star Special/littichicken.webp",
        "patna style chick-a-litti delight": "images/menu/Full Menu/Star Special/littichicken.webp",
        "a1 swag combo - veg": "images/menu/Full Menu/Star Special/swagveg.webp",
        "desi veg swag meal": "images/menu/Full Menu/Star Special/swagveg.webp",
        "a1 swag combo - non veg": "images/menu/Full Menu/Star Special/swagnonveg.webp",
        "videshi non-veg swag meal": "images/menu/Full Menu/Star Special/swagnonveg.webp",
        "a1 punjab da swag": "images/menu/Full Menu/Star Special/punjabswag.webp",
        "punjab da swag meal - makke di roti te sarson da saag": "images/menu/Full Menu/Star Special/punjabswag.webp",
        "masterchef special thecha chowmein": "images/menu/Full Menu/Star Special/thechachowmein.webp",
        "masterchef ka thecha tadka chowmein": "images/menu/Full Menu/Star Special/thechachowmein.webp",
        "bambaiya butter blast pav bhaji": "images/menu/Full Menu/Star Special/pavbhaji.webp",
        "veg pizza": "images/menu/Full Menu/Pizza/vp.webp",
        "corn pizza": "images/menu/Full Menu/Pizza/cp.webp",
        "paneer pizza": "images/menu/Full Menu/Pizza/pp.webp",
        "chicken pizza": "images/menu/Full Menu/Pizza/chickenpizza.webp",
        "red sauce pasta": "images/menu/Full Menu/Pasta/rsp.webp",
        "white sauce pasta": "images/menu/Full Menu/Pasta/wsp.webp",
        "rajma chawal": "images/menu/Full Menu/Littiwale Rice Bowl Combos/rajmachawal.webp",
        "chole chawal": "images/menu/Full Menu/Littiwale Rice Bowl Combos/cholechawal.webp",
        "kadhi chawal": "images/menu/Full Menu/Littiwale Rice Bowl Combos/kadhichawal.webp",
        "kadi chawal": "images/menu/Full Menu/AI_Generated/kadi_chawal.webp",
        "veg maggie": "images/menu/Full Menu/Maggi/vegmaggi.webp",
        "cheese maggie": "images/menu/Full Menu/Maggi/cheesemaggi.webp",
        "dal tadka": "images/menu/Full Menu/Main Course/eggtadka.webp",
        "dal makhani": "images/menu/Full Menu/Main Course/eggtadka.webp",
        "paneer butter masala": "images/menu/Full Menu/Main Course/paneerbuttermasala.webp",
        "paneer masala": "images/menu/Full Menu/Main Course/paneermasala.webp",
        "palak paneer": "images/menu/Full Menu/Main Course/palakpaneer.webp",
        "chicken chatpata": "images/menu/Full Menu/Main Course/chickenchatpata.webp",
        "chicken masala": "images/menu/Full Menu/Main Course/chickenkadhai.webp",
        "chicken handi": "images/menu/Full Menu/Main Course/chickenhandi.webp",
        "chicken champaran": "images/menu/Full Menu/Main Course/champaranchicken.webp",
        "egg tadka": "images/menu/Full Menu/Main Course/eggtadka.webp",
        "fish curry": "images/menu/Full Menu/Main Course/fishcurry.webp",
        "mix veg": "images/menu/Full Menu/Main Course/mixveg.webp",
        "mushroom masala": "images/menu/Full Menu/Main Course/mushroommasala.webp",
        "kofta malai": "images/menu/Full Menu/Main Course/koftamalai.webp",
        "veg noodles": "images/menu/Full Menu/Noodles/vegnoodles.webp",
        "egg noodles": "images/menu/Full Menu/Noodles/eggnoodles.webp",
        "chicken noodles": "images/menu/Full Menu/Noodles/chickennoodles.webp",
        "mix veg noodles": "images/menu/Full Menu/Noodles/mixvegnoodles.webp",
        "mix non veg noodles": "images/menu/Full Menu/Noodles/mixnonvegnoodles.webp",
        "veg fried rice": "images/menu/Full Menu/Noodles/Rice/vfr.webp",
        "egg fried rice": "images/menu/Full Menu/Noodles/Rice/efr.webp",
        "chicken fried rice": "images/menu/Full Menu/Noodles/Rice/cfr.webp",
        "veg sandwich": "images/menu/Full Menu/Sandwiches/vs.webp",
        "cheese veg grilled sandwich": "images/menu/Full Menu/Sandwiches/vgs.webp",
        "veg sandwich clubbed": "images/menu/Full Menu/Sandwiches/vcs.webp",
        "mix veg sandwich clubbed": "images/menu/Full Menu/Sandwiches/vcs.webp",
        "chicken clubbed sandwich": "images/menu/Full Menu/Sandwiches/ccs.webp",
        "corn cheese sandwich grilled": "images/menu/Full Menu/Sandwiches/cornsandwich.webp",
        "corn sandwich clubbed": "images/menu/Full Menu/Sandwiches/clubbedcorn.webp",
        "paneer sandwich clubbed": "images/menu/Full Menu/Sandwiches/paneerclubbedsandwich.webp",
        "cheese chicken sandwich": "images/menu/Full Menu/Sandwiches/cheesechickensandwich.webp",
        "chilly chicken": "images/menu/Full Menu/Starters/chillychicken.webp",
        "chilly paneer": "images/menu/Full Menu/Starters/paneerchilly.webp",
        "mushroom chilly": "images/menu/Full Menu/Starters/mushroomchilly.webp",
        "veg manchurian": "images/menu/Full Menu/Starters/vegmanchurian.webp",
        "chilly gobi": "images/menu/Full Menu/Starters/gobic.webp",
        "veg thali": "images/menu/Full Menu/Thali/veg.webp",
        "paneer thali": "images/menu/Full Menu/Thali/veg.webp",
        "egg thali": "images/menu/Full Menu/Thali/egg.webp",
        "fish thali": "images/menu/Full Menu/Thali/fish.webp",
        "chicken thali": "images/menu/Full Menu/Thali/chicken.webp",
        "mutton thali": "images/menu/Full Menu/Thali/mutton.webp",
        "meals for one - chicken fried rice chilly chicken": "images/menu/Full Menu/Littiwale Meal for One/cccf.webp",
        "meals for one - chicken noodles chilly chicken": "images/menu/Full Menu/Littiwale Meal for One/cccn.webp",
        "meals for one - egg fried rice chilly chicken": "images/menu/Full Menu/Littiwale Meal for One/ccef.webp",
        "meals for one - egg noodles chilly chicken": "images/menu/Full Menu/Littiwale Meal for One/ccen.webp",
        "meals for one - lacha paratha chicken chilly": "images/menu/Full Menu/Littiwale Meal for One/cclp.webp",
        "meals for one - veg fried rice chicken chilly": "images/menu/Full Menu/Littiwale Meal for One/ccvf.webp",
        "meals for one - veg noodles chicken chilly": "images/menu/Full Menu/Littiwale Meal for One/ccvn.webp",
        "meals for one - veg fried rice paneer chilly": "images/menu/Full Menu/Littiwale Meal for One/pcvf.webp",
        "meals for one - veg noodles paneer chilly": "images/menu/Full Menu/Littiwale Meal for One/pcvn.webp",
        "meals for one - lacha paratha paneer chilly": "images/menu/Full Menu/Littiwale Meal for One/pclp.webp",
        "littiwale mega feast - chilly chicken chicken fried rice lacha paratha": "images/menu/Full Menu/Littiwale Mega Feast/cccflp.webp",
        "littiwale mega feast - chilly chicken egg fried rice lacha paratha": "images/menu/Full Menu/Littiwale Mega Feast/cceflp.webp",
        "littiwale mega feast - chilly chicken veg fried rice lacha paratha": "images/menu/Full Menu/Littiwale Mega Feast/ccvflp.webp",
        "littiwale mega feast - chilly paneer veg fried rice lacha paratha": "images/menu/Full Menu/Littiwale Mega Feast/pcvflp.webp",
        "veg hot n sour soup": "images/menu/Full Menu/Soup/soup.webp",
        "veg manchow soup": "images/menu/Full Menu/Soup/soup.webp",
        "chicken hot n sour soup": "images/menu/Full Menu/Soup/soup.webp",
        "chicken manchow soup": "images/menu/Full Menu/Soup/soup.webp",
        "laccha paratha": "images/menu/Full Menu/Breads/lacchaparatha.webp",
        "butter naan": "images/menu/Full Menu/Breads/lacchaparatha.webp",
        "tawa roti": "images/menu/Full Menu/Breads/tawaroti.webp",
        "garam gobi gully paratha": "images/menu/Full Menu/Breads/gobiparatha.webp",
        "punjabi patiala aloo paratha": "images/menu/Full Menu/Breads/alooparatha.webp",
        "dil se paneer paratha": "images/menu/Full Menu/Breads/paneerparatha.webp",
        "cheesy corn chulbuli paratha": "images/menu/Full Menu/Breads/cheesecornparatha.webp",
        "littiwale loaded paratha": "images/menu/Full Menu/Breads/littiwaleloadedparatha.webp",
        "makke di roti": "images/menu/Full Menu/Breads/makkediroti.webp",
        "aloo paratha": "images/menu/Full Menu/Breads/alooparatha.webp",
        "gobi paratha": "images/menu/Full Menu/Breads/gobiparatha.webp",
        "paneer paratha": "images/menu/Full Menu/Breads/paneerparatha.webp",
        "steam veg momo": "images/menu/Full Menu/AI_Generated/steamed_momos.webp",
        "steam paneer momo": "images/menu/Full Menu/AI_Generated/steamed_momos.webp",
        "kurkure veg momo": "images/menu/Full Menu/AI_Generated/kurkure_momos.webp",
        "paneer kurkure momo": "images/menu/Full Menu/AI_Generated/kurkure_momos.webp",
        "fried veg momo": "images/menu/Full Menu/AI_Generated/fried_momos.webp",
        "fried paneer momo": "images/menu/Full Menu/AI_Generated/fried_momos.webp",
        "pan fried veg momo": "images/menu/Full Menu/AI_Generated/fried_momos.webp",
        "pan fried paneer momo": "images/menu/Full Menu/AI_Generated/fried_momos.webp",
        "chakuli pitha with sabzi": "images/menu/Full Menu/AI_Generated/chakuli_pitha.webp",
        "chakuli pitha": "images/menu/Full Menu/AI_Generated/chakuli_pitha.webp",
        "dahi bara aloo dum": "images/menu/Full Menu/AI_Generated/dahi_bara_aloo_dum.webp",
        "idli": "images/menu/Full Menu/AI_Generated/idli_sambar.webp",
        "dhokla": "images/menu/Full Menu/AI_Generated/khaman_dhokla.webp",
        "puri sabzi": "images/menu/Full Menu/AI_Generated/puri_sabzi.webp",
        "sabzi": "images/menu/Full Menu/AI_Generated/puri_sabzi.webp",
        "chole bhature": "images/menu/Full Menu/AI_Generated/chole_bhature.webp",
        "upma": "images/menu/Full Menu/AI_Generated/rava_upma.webp",
        "lassi": "images/menu/Full Menu/AI_Generated/punjabi_lassi.webp",
        "mango shake": "images/menu/Full Menu/AI_Generated/fruit_shakes.webp",
        "chocolate shake": "images/menu/Full Menu/AI_Generated/fruit_shakes.webp",
        "pineapple shake": "images/menu/Full Menu/AI_Generated/fruit_shakes.webp",
        "butterscotch shake": "images/menu/Full Menu/AI_Generated/fruit_shakes.webp",
        "cold coffee": "images/menu/Full Menu/AI_Generated/cold_coffee.webp",
        "buttermilk": "images/menu/Full Menu/AI_Generated/punjabi_lassi.webp",
        "banana shake": "images/menu/Full Menu/AI_Generated/fruit_shakes.webp",
        "oreo shake": "images/menu/Full Menu/AI_Generated/fruit_shakes.webp",
        "oreo banana shake": "images/menu/Full Menu/AI_Generated/fruit_shakes.webp",
        "dahi": "images/menu/Full Menu/AI_Generated/punjabi_lassi.webp",
        "rice": "images/menu/Full Menu/AI_Generated/plain_rice.webp"
    };
    menuImageMap = Object.assign({}, DEFAULT_IMAGE_MAP);

    const ADMIN_API_BASE_URL = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
        ? 'http://localhost:5001/api'
        : 'https://admin.littiwale.co.in/api';

    const IS_LOCALHOST = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    const ADMIN_SERVER_ORIGIN = IS_LOCALHOST
        ? 'http://localhost:5001'
        : 'https://admin.littiwale.co.in';

    function resolveAssetUrl(rawUrl, fallbackDishName = '') {
        const norm = fallbackDishName ? getNormalizedName(fallbackDishName) : '';
        const localBundled = (norm && typeof DEFAULT_IMAGE_MAP !== 'undefined' && DEFAULT_IMAGE_MAP[norm]) ? DEFAULT_IMAGE_MAP[norm] : '';
        if (!rawUrl || rawUrl === 'images/logo.png' || String(rawUrl).trim() === '') {
            return localBundled || 'images/logo.png';
        }
        const str = String(rawUrl).trim();
        // Always prioritize Supabase/Admin media proxy (/api/assets/...); fallback to local only on error
        if (str.startsWith('/api/assets/')) {
            return `${ADMIN_SERVER_ORIGIN}${str}`;
        }
        if (!IS_LOCALHOST && str.startsWith('http://localhost:5001/api/assets/')) {
            return str.replace('http://localhost:5001', ADMIN_SERVER_ORIGIN);
        }
        return str;
    }

    window.lwOnImgError = function (imgEl, fallbackImg = 'images/logo.png') {
        if (!imgEl) return;
        const current = imgEl.getAttribute('src') || '';
        if (!imgEl.dataset.triedFallback && fallbackImg && fallbackImg !== 'images/logo.png' && current !== fallbackImg) {
            imgEl.dataset.triedFallback = '1';
            imgEl.src = fallbackImg;
            return;
        }
        imgEl.onerror = null;
        imgEl.src = 'images/logo.png';
    };

    async function fetchWithTimeout(url, timeoutMs = 8000, fetchOpts = {}) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const response = await fetch(url, Object.assign({ signal: controller.signal }, fetchOpts));
            if (!response.ok) {
                clearTimeout(timeoutId);
                return null;
            }
            const data = await response.json();
            clearTimeout(timeoutId);
            return data;
        } catch (e) {
            clearTimeout(timeoutId);
            return null;
        }
    }

    let popularAutoRefreshTimer = null;
    let featuredOverrideExpiryTimer = null;

    function isClientFeaturedOverrideActive(cfg, nowMs = Date.now()) {
        if (!cfg || cfg.isActive !== true) return false;
        if (!Array.isArray(cfg.priorityProductIds) || cfg.priorityProductIds.length === 0) return false;
        if (cfg.expiresAt) {
            const expMs = Date.parse(cfg.expiresAt);
            if (Number.isFinite(expMs) && nowMs >= expMs) return false;
        }
        return true;
    }

    function scheduleFeaturedOverrideExpiryTimer() {
        if (featuredOverrideExpiryTimer) {
            clearTimeout(featuredOverrideExpiryTimer);
            featuredOverrideExpiryTimer = null;
        }
        const cfg = window.lwFeaturedOverrideConfig;
        if (!cfg || cfg.isActive !== true || !cfg.expiresAt) return;
        const expMs = Date.parse(cfg.expiresAt);
        if (!Number.isFinite(expMs)) return;
        const remainingMs = expMs - Date.now();
        if (remainingMs <= 0) return;

        // Browser setTimeout max delay is ~24.8 days (2147483647 ms); chain safely until actual expiry
        const waitMs = Math.min(remainingMs + 250, 2147483647);
        featuredOverrideExpiryTimer = setTimeout(() => {
            if (Date.now() >= expMs) {
                try { localStorage.removeItem('lw_popular_random_v1'); } catch (e) { }
                if (typeof window.fetchPopularSelection === 'function') {
                    window.fetchPopularSelection(true);
                }
                if (isMenuDataLoaded) initMenuDisplay();
            } else {
                scheduleFeaturedOverrideExpiryTimer();
            }
        }, waitMs);
    }

    function schedulePopularRefreshTimer(nextRefreshAt) {
        if (popularAutoRefreshTimer) {
            clearTimeout(popularAutoRefreshTimer);
            popularAutoRefreshTimer = null;
        }
        const targetMs = Number(nextRefreshAt) || (Date.now() + 3600000);
        const delayMs = Math.max(5000, Math.min(targetMs - Date.now() + 500, 3600000 + 5000));
        popularAutoRefreshTimer = setTimeout(() => {
            if (typeof window.fetchPopularSelection === 'function') {
                window.fetchPopularSelection(true);
            }
        }, delayMs);
    }

    window.fetchPopularSelection = async function (silentRefresh = false) {
        try {
            const popRes = await fetchWithTimeout(`${ADMIN_API_BASE_URL}/menu/popular?t=${Date.now()}`, 15000, { cache: 'no-store' });
            if (popRes && Array.isArray(popRes.items) && popRes.items.length > 0) {
                window.lwPopularSelection = popRes;
                try { localStorage.setItem('lw_popular_random_v1', JSON.stringify(popRes)); } catch (e) { }
                schedulePopularRefreshTimer(popRes.nextRefreshAt);
                if (isMenuDataLoaded && !isDedicatedMenuPagePath()) initMenuDisplay();
            } else if (!silentRefresh && Array.isArray(popRes)) {
                window.lwPopularSelection = { items: popRes, nextRefreshAt: Date.now() + 3600000 };
                if (isMenuDataLoaded && !isDedicatedMenuPagePath()) initMenuDisplay();
            }
        } catch (e) { }
    };

    async function initMenu() {
        try {
            const cachedCatsStr = localStorage.getItem('lw_cached_categories_v1');
            if (cachedCatsStr) {
                const parsedCats = JSON.parse(cachedCatsStr);
                if (Array.isArray(parsedCats) && parsedCats.length > 0) {
                    applyLiveCategories(parsedCats, { skipRender: true });
                }
            }
        } catch (e) { }

        try {
            const cachedOverrideStr = localStorage.getItem('lw_cached_featured_override_v1');
            if (cachedOverrideStr) {
                const parsedOverride = JSON.parse(cachedOverrideStr);
                if (parsedOverride && typeof parsedOverride === 'object') {
                    window.lwFeaturedOverrideConfig = parsedOverride;
                    scheduleFeaturedOverrideExpiryTimer();
                }
            }
        } catch (e) { }

        try {
            const cachedPopStr = localStorage.getItem('lw_popular_random_v1');
            if (cachedPopStr) {
                const parsedPop = JSON.parse(cachedPopStr);
                const nextMs = Number(parsedPop?.nextRefreshAt) || 0;
                if (parsedPop && Array.isArray(parsedPop.items) && parsedPop.items.length > 0 && nextMs > Date.now()) {
                    window.lwPopularSelection = parsedPop;
                    schedulePopularRefreshTimer(nextMs);
                }
            }
        } catch (e) { }

        // Fast Instant Render from Local Cache (0ms)
        try {
            const cachedMenuStr = localStorage.getItem('lw_cached_menu_v4');
            if (cachedMenuStr) {
                const cachedArr = JSON.parse(cachedMenuStr);
                if (Array.isArray(cachedArr) && cachedArr.length > 0 && (!menuData || menuData.length === 0)) {
                    menuData = cachedArr.map(it => {
                        const fixedImg = resolveAssetUrl(it.image, it.name);
                        const norm = getNormalizedName(it.name);
                        if (fixedImg) menuImageMap[norm] = fixedImg;
                        return Object.assign({}, it, { image: fixedImg });
                    });
                    isMenuDataLoaded = true;
                    initMenuDisplay();
                }
            }
        } catch (e) { }

        // Fetch 1-hour randomized Popular Dishes snapshot from server (Admin-controlled manual refresh only)
        window.fetchPopularSelection(false).catch(() => { });

        // Parallel Independent Async Network Fetching (Direct from MongoDB API)

        // 1. Announcements fetch (no-store + cache-buster so Admin changes reflect immediately)
        try {
            const cachedAnn = localStorage.getItem('lw_cached_announcements_v1');
            if (cachedAnn) {
                const parsedAnn = JSON.parse(cachedAnn);
                if (Array.isArray(parsedAnn) && parsedAnn.length > 0) {
                    window.liveAnnouncements = parsedAnn;
                    initAnnouncements(parsedAnn);
                }
            }
        } catch (e) { }

        fetchWithTimeout(`${ADMIN_API_BASE_URL}/announcements?t=${Date.now()}`, 8000, { cache: 'no-store' }).then(apiAnnouncements => {
            if (Array.isArray(apiAnnouncements)) {
                window.liveAnnouncements = apiAnnouncements;
                try { localStorage.setItem('lw_cached_announcements_v1', JSON.stringify(apiAnnouncements)); } catch (e) { }
                initAnnouncements(apiAnnouncements);
            }
        }).catch(() => { });

        // Fast Instant Render from Cached Festive Offer
        try {
            const cachedOfferStr = localStorage.getItem('lw_cached_festive_offer_v1');
            if (cachedOfferStr) {
                const parsedOffer = JSON.parse(cachedOfferStr);
                if (parsedOffer && typeof parsedOffer === 'object') {
                    window.lwFestiveOfferConfig = parsedOffer;
                    if (typeof renderMenuFreeGiftBanner === 'function') renderMenuFreeGiftBanner();
                }
            }
        } catch (e) { }

        // 2. Settings & Store Status fetch (no-store so Admin offer toggle reflects immediately)
        fetchWithTimeout(`${ADMIN_API_BASE_URL}/settings?t=${Date.now()}`, 8000, { cache: 'no-store' }).then(apiSettings => {
            if (apiSettings && Array.isArray(apiSettings)) {
                processSettings(apiSettings);
            }
        }).catch(() => { });

        // 3. Live Coupons Loader (Supports % Percentage & ₹ Flat discounts)
        window.loadLiveCoupons = async function () {
            try {
                const apiCoupons = await fetchWithTimeout(`${ADMIN_API_BASE_URL}/coupons`, 5000);
                if (apiCoupons && Array.isArray(apiCoupons)) {
                    availableCoupons = apiCoupons.map(c => {
                        const isPct = (c.discountType || 'percentage').toLowerCase() === 'percentage' || (c.type || '').toLowerCase() === 'percent';
                        const discVal = Number(c.discount || c.discountValue || 0);
                        const minOrd = Number(c.minOrder || c.minOrderValue || 0);
                        const maxCap = isPct ? Number(c.maxDiscount || c.maxDiscountAmount || 0) : 0;
                        const desc = c.description || (isPct
                            ? `Get upto ${discVal}% OFF on orders above ₹${minOrd}`
                            : `Flat ₹${discVal} OFF on orders above ₹${minOrd}`);

                        return {
                            _id: c._id || c.id,
                            code: (c.code || '').toUpperCase().trim(),
                            discountType: isPct ? 'percentage' : 'flat',
                            type: isPct ? 'PERCENT' : 'FLAT',
                            discount: discVal,
                            minOrder: minOrd,
                            maxDiscount: maxCap,
                            description: desc,
                            active: c.isActive !== false && c.isAvailable !== false
                        };
                    });
                    window.liveCoupons = availableCoupons;
                }
            } catch (e) {
                console.warn("Could not fetch live coupons:", e);
            }
            return availableCoupons;
        };

        window.loadLiveCoupons().catch(() => { });

        // 4. Categories fetch
        fetchWithTimeout(`${ADMIN_API_BASE_URL}/categories`, 5000).then(apiCategories => {
            if (apiCategories && Array.isArray(apiCategories)) {
                try { localStorage.setItem('lw_cached_categories_v1', JSON.stringify(apiCategories)); } catch (e) { }
                applyLiveCategories(apiCategories);
            }
        }).catch(() => { });

        // 5. Menu fetch from Supabase Admin API
        try {
            const menuFetchStart = Date.now();
            console.log('%c🌐 [LITTIWALE] Fetching LIVE MENU directly from Admin Supabase API: ' + ADMIN_API_BASE_URL + '/menu', 'color:#3b82f6; font-weight:bold;');
            const apiMenu = await fetchWithTimeout(`${ADMIN_API_BASE_URL}/menu`, 15000);

            let finalMenu = [];
            let finalMap = {};

            if (apiMenu && Array.isArray(apiMenu) && apiMenu.length > 0) {
                console.log(`%c⚡ [LITTIWALE] LIVE MENU LOADED FROM SUPABASE in ${Date.now() - menuFetchStart}ms (${apiMenu.length} items)`, 'color:#22c55e; font-weight:bold; font-size:12px;');
                apiMenu.forEach(item => {
                    const id = item._id || item.id;
                    const norm = getNormalizedName(item.name);
                    let avail = item.locationAvailability || item.availability || 'both';

                    // Category Mappings:
                    if (item.category === 'Tiffin Specials' || item.category === 'Daily Meal Specials' || (item.name && /upma|dhokla|idli|puri sabzi|chakuli/i.test(item.name))) {
                        avail = 'outlet_only';
                    }
                    if (item.category === 'Littiwale Rice Bowl Combos') {
                        avail = 'both';
                    }

                    // Preserve and prioritize item image from API, fallback to DEFAULT_IMAGE_MAP
                    const resolvedImage = resolveAssetUrl(item.image, item.name);

                    if (resolvedImage) {
                        finalMap[norm] = resolvedImage;
                    }

                    finalMenu.push({
                        id: id,
                        numericId: Number(item.id || item._id) || 0,
                        _id: id,
                        createdAt: item.createdAt || null,
                        name: item.name,
                        category: item.category,
                        subcategory: item.subcategory || '',
                        price: Number(item.price) || 0,
                        originalPrice: item.originalPrice ? Number(item.originalPrice) : undefined,
                        description: (item.description && item.description !== 'nan' && item.description !== 'undefined') ? item.description : '',
                        note: item.note || item.description || '',
                        veg: (item.dietaryPreference === 'non-veg' || item.veg === 'nonveg') ? 'nonveg' : 'veg',
                        dietaryPreference: item.dietaryPreference || ((item.veg === 'nonveg') ? 'non-veg' : 'veg'),
                        inStock: item.isAvailable !== false && item.inStock !== false,
                        isAvailable: item.isAvailable !== false && item.inStock !== false,
                        availability: avail,
                        locationAvailability: avail,
                        isSpicy: item.isSpicy || false,
                        spicyLevel: item.spicyLevel || ((item.name && /thecha/i.test(item.name)) ? 3 : (item.isSpicy ? 1 : 0)),
                        image: resolvedImage,
                        isCraziestDeal: item.isCraziestDeal === true || item.category === 'Craziest Deals of the Hour' || (item.category && item.category.toLowerCase().includes('craziest deal')),
                        isCombo: item.isCombo || false,
                        options: Array.isArray(item.options) ? item.options : [],
                        variant: item.variant || '',
                        variants: Array.isArray(item.variants)
                            ? item.variants.map(variant => ({
                                ...variant,
                                image: variant.image ? resolveAssetUrl(variant.image, item.name) : ''
                            }))
                            : []
                    });
                });

                // Set live data and render UI IMMEDIATELY from API
                menuData = finalMenu;
                menuImageMap = Object.assign({}, DEFAULT_IMAGE_MAP, finalMap);
                isMenuDataLoaded = true;
                try {
                    localStorage.setItem('lw_cached_menu_v4', JSON.stringify(menuData));
                } catch (e) { }
                initMenuDisplay();
            } else if (!menuData || menuData.length === 0) {
                // If API is empty/unreachable, load local data/menu.json fallback
                console.warn("%c⚠️ [LITTIWALE] Admin API unreachable, loading local menu.json fallback", 'color:#eab308; font-weight:bold;');
                try {
                    const localMenu = await fetchWithTimeout('data/menu.json', 3000);
                    if (localMenu && Array.isArray(localMenu)) {
                        console.log('%c📁 [LITTIWALE] Loaded from local data/menu.json (' + localMenu.length + ' items)', 'color:#eab308;');
                        menuData = localMenu.map(it => {
                            const norm = getNormalizedName(it.name);
                            const img = it.image || DEFAULT_IMAGE_MAP[norm] || 'images/logo.png';
                            finalMap[norm] = img;
                            return Object.assign({}, it, { image: img });
                        });
                        menuImageMap = Object.assign({}, DEFAULT_IMAGE_MAP, finalMap);
                        isMenuDataLoaded = true;
                        initMenuDisplay();
                    }
                } catch (errLocal) { }
            }
        } catch (error) {
            console.error('Error processing menu from Admin API:', error);
            if (menuGrid && (!menuData || menuData.length === 0)) {
                menuGrid.innerHTML = '<div class="error" style="grid-column: 1/-1; text-align: center; color: red; padding: 20px;">Failed to load menu items from Admin API. Please refresh or check connection.</div>';
            }
        }
    }

    function applyHeroCms(setting) {
        if (!setting) return;
        const heroTagline = document.querySelector('.hero-text-content .cursive-tagline');
        if (heroTagline && setting.heroTagline) heroTagline.textContent = setting.heroTagline;

        const heroTitle = document.querySelector('.hero-text-content .hero-title');
        if (heroTitle && setting.heroTitle) {
            heroTitle.innerHTML = setting.heroTitle.replace(/♡/g, '<span>♡</span>');
        }

        const heroSubtitle = document.querySelector('.hero-subtitle');
        if (heroSubtitle && setting.heroDesc) heroSubtitle.textContent = setting.heroDesc;

        const heroBtn1 = document.querySelector('.hero-buttons a.btn-primary');
        if (heroBtn1 && setting.heroBtn1Text) {
            heroBtn1.innerHTML = `<i class="fas fa-shopping-bag" style="margin-right: 8px;"></i> ${setting.heroBtn1Text}`;
            if (setting.heroBtn1Link) heroBtn1.href = setting.heroBtn1Link;
        }

        const heroBtn2 = document.querySelector('.hero-buttons a.btn-whatsapp');
        if (heroBtn2 && setting.heroBtn2Text) {
            heroBtn2.innerHTML = `<i class="fab fa-whatsapp" style="font-size: 1.2rem; margin-right: 6px;"></i> ${setting.heroBtn2Text}`;
            if (setting.heroBtn2Link) heroBtn2.href = setting.heroBtn2Link;
        }

        const heroBtn3 = document.querySelector('.hero-buttons button.btn-outline');
        if (heroBtn3 && setting.heroBtn3Text) heroBtn3.textContent = setting.heroBtn3Text;

        const trust1 = document.querySelector('.trust-badges-bar .trust-badge-item:nth-child(1) span');
        if (trust1 && setting.heroTrust1Text) trust1.textContent = setting.heroTrust1Text;

        const trust2 = document.querySelector('.trust-badges-bar .trust-badge-item:nth-child(2) span');
        if (trust2 && setting.heroTrust2Text) trust2.textContent = setting.heroTrust2Text;

        const badgeText = document.querySelector('.floating-food-badge span:nth-of-type(1)');
        if (badgeText && setting.heroBadgeText) badgeText.textContent = setting.heroBadgeText;

        const badgeSubtext = document.querySelector('.floating-food-badge span:nth-of-type(2)');
        if (badgeSubtext && setting.heroBadgeSubtext) badgeSubtext.textContent = setting.heroBadgeSubtext;

        const navLogos = document.querySelectorAll('.nav-brand img, .footer-brand img, .logo img');
        if (navLogos && setting.logoImage) {
            const logoSrc = resolveAssetUrl(setting.logoImage);
            navLogos.forEach(img => {
                img.onerror = () => { img.onerror = null; img.src = 'images/logo.png'; };
                img.src = logoSrc;
            });
        }

        const heroImg = document.querySelector('.hero-food-presentation img.hero-food-plate');
        if (heroImg) {
            heroImg.onerror = () => {
                heroImg.onerror = null;
                heroImg.src = 'images/logo.png';
            };
            if (setting.logoImage) {
                heroImg.src = resolveAssetUrl(setting.logoImage);
            }
        }

        const heroHeader = document.querySelector('header.hero-section') || document.querySelector('header');
        if (heroHeader && setting.heroImage) {
            const heroSrc = resolveAssetUrl(setting.heroImage);
            heroHeader.style.backgroundImage = `radial-gradient(circle at 70% 50%, rgba(30, 25, 15, 0.85) 0%, rgba(13, 13, 15, 0.95) 70%), url('${heroSrc}')`;
        }
    }

    function applyAboutCms(setting) {
        if (!setting) return;
        const aboutTagline = document.querySelector('#about .cursive-tagline');
        if (aboutTagline && setting.aboutTagline) aboutTagline.textContent = setting.aboutTagline;

        const aboutHeading = document.querySelector('#about h2.luxury-heading');
        if (aboutHeading && setting.aboutHeading) {
            const parts = setting.aboutHeading.split(' ');
            if (parts.length > 1) {
                const last = parts.pop();
                aboutHeading.innerHTML = `${parts.join(' ')} <span>${last}</span>`;
            } else {
                aboutHeading.textContent = setting.aboutHeading;
            }
        }

        const storySub = document.querySelector('.about-card-story .cursive-subtitle');
        if (storySub && setting.aboutStorySubtitle) storySub.textContent = setting.aboutStorySubtitle;

        const storyTitle = document.querySelector('.about-card-story h2');
        if (storyTitle && setting.aboutStoryTitle) storyTitle.textContent = setting.aboutStoryTitle;

        const storyText = document.querySelector('.about-card-story p');
        if (storyText && setting.aboutStoryText) storyText.textContent = setting.aboutStoryText;

        const storyCta = document.querySelector('.about-card-story a.btn');
        if (storyCta && setting.aboutStoryCtaText) {
            storyCta.innerHTML = `${setting.aboutStoryCtaText} <i class="fab fa-whatsapp" style="margin-left: 6px;"></i>`;
            if (setting.aboutStoryCtaLink) storyCta.href = setting.aboutStoryCtaLink;
        }

        const aboutImg = document.querySelector('.about-ambience-card img');
        if (aboutImg && setting.aboutImage) {
            aboutImg.onerror = () => { aboutImg.onerror = null; aboutImg.src = 'images/about-img.webp'; };
            aboutImg.src = resolveAssetUrl(setting.aboutImage);
        }

        const statNum = document.querySelector('.ambience-stat-badge .stat-num');
        if (statNum && setting.statNum) statNum.textContent = setting.statNum;

        const statText = document.querySelector('.ambience-stat-badge .stat-text');
        if (statText && setting.statText) statText.innerHTML = setting.statText.replace(/\n/g, '<br>');

        // 4 Perks (Why Choose Us feature grid)
        const perk1H = document.querySelector('.about-features-4grid .feature-box-item:nth-child(1) h4');
        const perk1P = document.querySelector('.about-features-4grid .feature-box-item:nth-child(1) p');
        if (perk1H && setting.perk1Title) perk1H.textContent = setting.perk1Title;
        if (perk1P && setting.perk1Text) perk1P.textContent = setting.perk1Text;

        const perk2H = document.querySelector('.about-features-4grid .feature-box-item:nth-child(2) h4');
        const perk2P = document.querySelector('.about-features-4grid .feature-box-item:nth-child(2) p');
        if (perk2H && setting.perk2Title) perk2H.textContent = setting.perk2Title;
        if (perk2P && setting.perk2Text) perk2P.textContent = setting.perk2Text;

        const perk3H = document.querySelector('.about-features-4grid .feature-box-item:nth-child(3) h4');
        const perk3P = document.querySelector('.about-features-4grid .feature-box-item:nth-child(3) p');
        if (perk3H && setting.perk3Title) perk3H.textContent = setting.perk3Title;
        if (perk3P && setting.perk3Text) perk3P.textContent = setting.perk3Text;

        const perk4H = document.querySelector('.about-features-4grid .feature-box-item:nth-child(4) h4');
        const perk4P = document.querySelector('.about-features-4grid .feature-box-item:nth-child(4) p');
        if (perk4H && setting.perk4Title) perk4H.textContent = setting.perk4Title;
        if (perk4P && setting.perk4Text) perk4P.textContent = setting.perk4Text;

        // Bulk Order Banner
        const bulkTitle = document.querySelector('.reserve-banner-card .reserve-info h3');
        if (bulkTitle && setting.bulkBannerTitle) bulkTitle.textContent = setting.bulkBannerTitle;

        const bulkSub = document.querySelector('.reserve-banner-card .reserve-info p');
        if (bulkSub && setting.bulkBannerSub) bulkSub.textContent = setting.bulkBannerSub;

        const bulkCta = document.querySelector('.reserve-banner-card a.btn-whatsapp');
        if (bulkCta && setting.bulkBannerCtaText) {
            bulkCta.innerHTML = `<i class="fab fa-whatsapp" style="font-size: 1.2rem; margin-right: 8px;"></i> ${setting.bulkBannerCtaText}`;
            if (setting.bulkBannerCtaLink) bulkCta.href = setting.bulkBannerCtaLink;
        }
    }

    function applySeoCms(setting) {
        if (!setting) return;
        if (setting.seoTitle) {
            document.title = setting.seoTitle;
            const ogTitle = document.querySelector('meta[property="og:title"]');
            if (ogTitle) ogTitle.content = setting.seoTitle;
        }
        if (setting.seoDescription) {
            const metaDesc = document.querySelector('meta[name="description"]');
            if (metaDesc) metaDesc.content = setting.seoDescription;
            const ogDesc = document.querySelector('meta[property="og:description"]');
            if (ogDesc) ogDesc.content = setting.seoDescription;
        }
        if (setting.seoKeywords) {
            const metaKeywords = document.querySelector('meta[name="keywords"]');
            if (metaKeywords) metaKeywords.content = setting.seoKeywords;
        }
        if (setting.seoOgImage) {
            const ogImg = document.querySelector('meta[property="og:image"]');
            if (ogImg) ogImg.content = setting.seoOgImage;
        }
        if (setting.googleVerificationTag) {
            let gvMeta = document.querySelector('meta[name="google-site-verification"]');
            if (!gvMeta) {
                gvMeta = document.createElement('meta');
                gvMeta.name = 'google-site-verification';
                document.head.appendChild(gvMeta);
            }
            gvMeta.content = setting.googleVerificationTag;
        }
    }

    function processSettings(apiSettings) {
        if (!apiSettings || !Array.isArray(apiSettings)) return;
        window.littiWaleSettings = apiSettings;

        // Extract Admin-controlled delivery rate (stored in Cloud Kitchen / store settings)
        const cloudSetting = apiSettings.find(s => s.storeId === 'cloud') || apiSettings[0] || {};
        const parsedDeliveryRate = Number(cloudSetting.deliveryRateKm || cloudSetting.deliveryRate || cloudSetting.deliveryRatePerKm);
        if (!isNaN(parsedDeliveryRate) && parsedDeliveryRate > 0) {
            window.adminDeliveryRate = parsedDeliveryRate;
        }

        // Apply Festive Treats Auto Free-Gift Offer config
        if (cloudSetting && cloudSetting.festiveOffer !== undefined) {
            window.lwFestiveOfferConfig = cloudSetting.festiveOffer || null;
            try {
                if (cloudSetting.festiveOffer) {
                    localStorage.setItem('lw_cached_festive_offer_v1', JSON.stringify(cloudSetting.festiveOffer));
                } else {
                    localStorage.removeItem('lw_cached_festive_offer_v1');
                }
            } catch (e) { }
            if (typeof renderMenuFreeGiftBanner === 'function') renderMenuFreeGiftBanner();
            if (typeof updateCartUI === 'function') updateCartUI();
        }

        // Apply Temporary Featured Priority Override (New Arrivals + Popular spotlight pool with auto-expiry)
        if (cloudSetting && cloudSetting.featuredOverride !== undefined) {
            window.lwFeaturedOverrideConfig = cloudSetting.featuredOverride || null;
            try {
                if (cloudSetting.featuredOverride) {
                    localStorage.setItem('lw_cached_featured_override_v1', JSON.stringify(cloudSetting.featuredOverride));
                } else {
                    localStorage.removeItem('lw_cached_featured_override_v1');
                }
            } catch (e) { }
            scheduleFeaturedOverrideExpiryTimer();
            if (isMenuDataLoaded) initMenuDisplay();
        }

        // Apply Hero, About, Dabba & SEO CMS from live settings
        applyHeroCms(cloudSetting);
        applyAboutCms(cloudSetting);
        applySeoCms(cloudSetting);
        if (typeof window.updatePlanDataFromCms === 'function') {
            window.updatePlanDataFromCms(cloudSetting);
        }

        // Notify timing components
        document.dispatchEvent(new CustomEvent('littiWaleSettingsLoaded', { detail: apiSettings }));

        const currentLoc = sessionStorage.getItem('littiWaleLocation') || 'cloud';
        let isOffline = false;
        let offlineReason = '';

        const targetSetting = apiSettings.find(s => s.storeId === currentLoc) || apiSettings.find(s => s.storeId === 'cloud') || apiSettings[0];
        if (targetSetting && targetSetting.isOnline === false) {
            isOffline = true;
            offlineReason = targetSetting.offlineReason || `The ${targetSetting.storeName} is currently offline.`;
        }

        const isMaintenance = apiSettings.some(s => s.isMaintenanceMode === true);
        const existingBanner = document.getElementById('store-offline-banner');

        if (isMaintenance) {
            if (existingBanner) existingBanner.remove();
        } else if (isOffline) {
            if (!existingBanner) {
                const banner = document.createElement('div');
                banner.id = 'store-offline-banner';
                banner.style.cssText = 'background-color: #ef4444; color: white; text-align: center; padding: 12px; font-weight: bold; position: sticky; top: 0; z-index: 9999; width: 100%; box-shadow: 0 4px 6px rgba(0,0,0,0.2);';
                banner.innerHTML = `⚠️ ${offlineReason}`;
                document.body.prepend(banner);
            } else {
                existingBanner.innerHTML = `⚠️ ${offlineReason}`;
            }
        } else if (existingBanner) {
            existingBanner.remove();
        }
        // Check Global Website Maintenance Mode
        checkMaintenanceMode(apiSettings);
    }

    // Global Website Maintenance Mode System with Instant Admin Bypass
    function checkMaintenanceMode(apiSettings) {
        const isMaintenance = apiSettings.some(s => s.isMaintenanceMode === true);
        if (!isMaintenance) {
            localStorage.removeItem('littiwale_maintenance_bypass');
            sessionStorage.removeItem('littiwale_maintenance_bypass');
            const existingMaint = document.getElementById('lw-maintenance-overlay');
            if (existingMaint) existingMaint.remove();
            return;
        }

        // Check for Admin Testing Bypass via URL parameters:
        const params = new URLSearchParams(window.location.search);
        const hasUrlBypass = params.get('admin') === '1' || params.get('bypass') === '1' || params.get('preview') === 'littiwale2026';
        if (hasUrlBypass) {
            localStorage.setItem('littiwale_maintenance_bypass', 'true');
            console.log('🔓 [LITTIWALE] Maintenance Mode Bypassed via Admin Secret URL!');
        }

        const isLocallyBypassed = localStorage.getItem('littiwale_maintenance_bypass') === 'true' || sessionStorage.getItem('littiwale_maintenance_bypass') === 'true';
        if (isLocallyBypassed || hasUrlBypass) {
            console.log('🔓 [LITTIWALE] Maintenance Mode Bypassed via active Admin Session!');
            document.getElementById('lw-maintenance-overlay')?.remove();
            return;
        }

        // Customer is NOT bypassed -> Render Luxury Full-screen Maintenance Page
        const doc = apiSettings.find(s => s.maintenanceMessage) || apiSettings[0] || {};
        renderMaintenancePage(doc.maintenanceMessage);
    }

    function renderMaintenancePage(customMsg) {
        if (document.getElementById('lw-maintenance-overlay')) return;

        const notice = customMsg || 'We are currently upgrading our website to serve you better! In the meantime, our kitchen is 100% active and open — please place your order directly via Call, WhatsApp, or Zomato below.';

        const overlay = document.createElement('div');
        overlay.id = 'lw-maintenance-overlay';
        overlay.style.cssText = `
            position: fixed; inset: 0; background: #08080a;
            z-index: 99999999; display: flex; align-items: center; justify-content: center;
            padding: 20px; box-sizing: border-box; overflow-y: auto;
            font-family: 'Plus Jakarta Sans', 'Poppins', -apple-system, sans-serif;
        `;

        overlay.innerHTML = `
            <div style="max-width: 560px; width: 100%; text-align: center; background: linear-gradient(145deg, #141418, #0e0e12); border: 1.5px solid rgba(245, 158, 11, 0.4); border-radius: 24px; padding: 40px 26px; box-shadow: 0 30px 80px rgba(0,0,0,0.9); position: relative;">
                
                <!-- Animated Icon -->
                <div style="width: 84px; height: 84px; margin: 0 auto 20px; border-radius: 24px; background: rgba(245, 158, 11, 0.15); border: 1.5px solid rgba(245, 158, 11, 0.4); display: flex; align-items: center; justify-content: center; font-size: 40px; box-shadow: 0 10px 30px rgba(245, 158, 11, 0.25);">
                    🛠️
                </div>

                <div style="display:inline-block; background:rgba(245, 158, 11, 0.2); color:#fbbf24; border:1px solid rgba(245, 158, 11, 0.4); padding:6px 16px; border-radius:30px; font-weight:800; font-size:12px; letter-spacing:1px; text-transform:uppercase; margin-bottom:14px;">
                    Scheduled Maintenance
                </div>

                <h1 style="font-size: 25px; font-weight: 900; color: #ffffff; margin: 0 0 12px; letter-spacing: -0.5px; line-height: 1.3;">
                    Hum Website Ko Aur Behtar Bana Rahe Hain! 🥘
                </h1>

                <p style="font-size: 13.5px; color: #cbd5e1; line-height: 1.6; margin: 0 0 28px;">
                    ${notice}
                </p>

                <div style="display: flex; flex-direction: column; gap: 12px; margin-bottom: 24px;">
                    <!-- WhatsApp Order Button -->
                    <a href="https://wa.me/916370680744?text=Hi%20Littiwale,%20I%20want%20to%20place%20an%20order" target="_blank" style="background: #25d366; color: #000; font-weight: 800; font-size: 15px; padding: 14px 20px; border-radius: 14px; text-decoration: none; display: flex; align-items: center; justify-content: center; gap: 10px; box-shadow: 0 6px 20px rgba(37, 211, 102, 0.35);">
                        <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24"><path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.275.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.045.072.045.419-.099.824z"/></svg>
                        <span>Order via WhatsApp (+91 63706 80744)</span>
                    </a>

                    <!-- Call Button -->
                    <a href="tel:+916370680744" style="background: rgba(255,255,255,0.06); color: #ffffff; border: 1.5px solid rgba(255,255,255,0.15); font-weight: 700; font-size: 14px; padding: 13px 20px; border-radius: 14px; text-decoration: none; display: flex; align-items: center; justify-content: center; gap: 8px;">
                        <span>📞 Call Restaurant Directly</span>
                    </a>

                    <!-- Zomato Button -->
                    <a href="https://zomato.onelink.me/xqzv/pehoc5j0" target="_blank" style="background: #e23744; color: #ffffff; font-weight: 800; font-size: 14px; padding: 13px 20px; border-radius: 14px; text-decoration: none; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 4px 15px rgba(226, 55, 68, 0.3);">
                        <span>Order on Zomato</span>
                    </a>
                </div>

                <!-- Admin Staff Unlock Link -->
                <div style="border-top: 1px dashed rgba(255,255,255,0.1); padding-top: 16px;">
                    <button type="button" onclick="window.promptAdminBypassPin()" style="background:none; border:none; color:#64748b; font-size:12px; cursor:pointer; text-decoration:underline;">
                        🔒 Staff / Admin Testing Bypass
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
    }

    window.promptAdminBypassPin = function () {
        const pin = prompt('Enter Admin Testing PIN to unlock live website preview:');
        if (pin === '1234' || pin === 'littiwale2026') {
            localStorage.setItem('littiwale_maintenance_bypass', 'true');
            alert('✅ Admin Bypass Active! Loading website...');
            const overlay = document.getElementById('lw-maintenance-overlay');
            if (overlay) overlay.remove();
            location.reload();
        } else if (pin) {
            alert('❌ Incorrect PIN');
        }
    };

    // Dynamic Instagram Reels Renderer (Syncs 100% Live with Admin CMS)
    async function initReels(reelsData) {
        const grid = document.querySelector('.reels-grid');
        if (!grid) return;

        const defaultReels = [
            { badge: 'Popular', badgeClass: 'popular', image: 'images/instagram/reel1.webp', link: 'https://www.instagram.com/reel/DM0OaRuTorz/' },
            { badge: 'Loved', badgeClass: 'loved', image: 'images/instagram/reel2.webp', link: 'https://www.instagram.com/reel/DVOCmnIk-Yt/' },
            { badge: 'Popular', badgeClass: 'popular', image: 'images/instagram/reel3.webp', link: 'https://www.instagram.com/reel/DUsneR7E1Vh/' },
            { badge: 'Popular', badgeClass: 'popular', image: 'images/instagram/reel4.webp', link: 'https://www.instagram.com/reel/DU20uoDE9vY/' },
            { badge: 'Loved', badgeClass: 'loved', image: 'images/instagram/reel5.webp', link: 'https://www.instagram.com/reel/DUVd2y6k_bG/' },
            { badge: 'Popular', badgeClass: 'popular', image: 'images/instagram/reel6.webp', link: 'https://www.instagram.com/reel/DTcsHKbE2C7/' }
        ];

        let list = reelsData;
        if (!list || !Array.isArray(list) || list.length === 0) {
            try {
                const res = await fetchWithTimeout(`${ADMIN_API_BASE_URL}/reels`, 4000);
                if (res && Array.isArray(res) && res.length > 0) list = res;
            } catch (e) { }
        }

        if (!list || !Array.isArray(list) || list.length === 0) list = defaultReels;

        grid.innerHTML = list.map(item => {
            const reelImg = resolveAssetUrl(item.image || item.thumbnail || 'images/logo.png');
            return `
            <a href="${item.link || item.url || '#'}" target="_blank" class="reel-card" title="Watch on Instagram">
                <span class="reel-badge ${item.badgeClass || (item.badge === 'Loved' ? 'loved' : 'popular')}">${item.badge || 'Popular'}</span>
                <img src="${reelImg}" alt="Littiwale Customer Review Reel" onerror="this.src='images/logo.png'">
            </a>
            `;
        }).join('');
    }

    // Helper: Normalize item name for image lookup
    function getNormalizedName(name) {
        if (!name) return "";
        return name.replace(/\(.*?\)/g, "").toLowerCase().trim();
    }

    // Helper: Get item image with fallback
    function getItemImage(name) {
        if (!name) return 'images/logo.png';
        const normalized = getNormalizedName(name);
        if (menuImageMap && menuImageMap[normalized] && menuImageMap[normalized] !== 'images/logo.png') {
            return menuImageMap[normalized];
        }
        if (typeof DEFAULT_IMAGE_MAP !== 'undefined' && DEFAULT_IMAGE_MAP[normalized]) {
            return DEFAULT_IMAGE_MAP[normalized];
        }
        return 'images/logo.png';
    }

    // Helper: Get Craziest Deal image (Folder based)
    function getDealImage(title) {
        if (!title) return 'images/logo.png';
        const cleanTitle = title.replace(/[\u{1F600}-\u{1F6FF}|\u{2600}-\u{26FF}|\u{1F300}-\u{1F5FF}|\u{1F900}-\u{1F9FF}]/gu, '').trim().toLowerCase();
        const norm = getNormalizedName(cleanTitle);

        if (DEFAULT_IMAGE_MAP[cleanTitle]) return DEFAULT_IMAGE_MAP[cleanTitle];
        if (DEFAULT_IMAGE_MAP[norm]) return DEFAULT_IMAGE_MAP[norm];
        if (menuImageMap && menuImageMap[norm] && menuImageMap[norm] !== 'images/logo.png' && !menuImageMap[norm].endsWith('.webp')) {
            return menuImageMap[norm];
        }

        const slug = cleanTitle.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        return `images/menu/Craziest Deal Menu/${slug}.webp`;
    }

    // Helper: Determine Smart 3-Tier Spicy Chilli Icon (Clean Emoji Badge, No Text!)
    function getSpicyChilliBadge(item, combinedText) {
        const text = (combinedText || "").toLowerCase();
        const category = (item.category || "").toLowerCase();

        // 1. NON-SPICY EXCLUSIONS (Drinks, Desserts, Shakes, Lassi, Plain Rice, Breads, Mild Sweets)
        const isNonSpicyCategory = /drink|beverage|shake|coffee|tea|lassi|dessert|sweet|bread|paratha|naan|roti/i.test(category);
        const isNonSpicyItem = /shake|coffee|tea|lassi|buttermilk|mojito|soda|water|ice cream|crush|smoothie|juice|sweet|dessert|gulab jamun|rasgulla|kheer|butter masala|shahi|korma|malai|dal makhani|plain|rice|jeera|bread|roti|naan|litti/i.test(text);

        if (isNonSpicyCategory || isNonSpicyItem) {
            // Exception: Only show if explicitly named 'chilly', 'schezwan', 'thecha', or 'naga'
            if (!/thecha|chilly|chilli|schezwan|naga/i.test(text)) {
                return '';
            }
        }

        // 2. LEVEL 3 (Triple Chilli 🌶️🌶️🌶️): Thecha items or explicit spicyLevel === 3
        if (item.spicyLevel === 3 || text.includes('thecha')) {
            return '<span class="spicy-chilli-badge" title="Extreme Spicy Level 3">🌶️🌶️🌶️</span>';
        }

        // 3. LEVEL 2 (Double Chilli 🌶️🌶️): Chilly, Schezwan, Naga, Volcano, Peri Peri, or explicit spicyLevel === 2
        if (item.spicyLevel === 2 || /chilly|chilli|schezwan|naga|volcano|fire/i.test(text)) {
            return '<span class="spicy-chilli-badge" title="Medium Spicy Level 2">🌶️🌶️</span>';
        }

        // 4. LEVEL 1 (Single Chilli 🌶️): Explicitly spicy items, Kadai, Vindaloo, Kolhapuri, Tikka Masala, Chatpata, or item.spicyLevel === 1
        if (item.spicyLevel === 1 || /\b(spicy|chatpata|peri peri|kolhapuri|vindaloo|kadai|tandoori tikka)\b/i.test(text)) {
            return '<span class="spicy-chilli-badge" title="Spicy Level 1">🌶️</span>';
        }

        return '';
    }

    // Initialize Live Admin Announcements
    let announcementInterval = null;
    let announcementTouchAbort = null;
    let lastRenderedAnnouncementSig = '';
    function initAnnouncements(announcements) {
        const section = document.getElementById('announcement');
        const carousel = document.getElementById('announcement-carousel');
        const dotsContainer = document.getElementById('announcement-dots');
        if (!section || !carousel) return;

        if (!announcements || !Array.isArray(announcements) || announcements.length === 0) {
            if (announcementInterval) {
                clearInterval(announcementInterval);
                announcementInterval = null;
            }
            lastRenderedAnnouncementSig = '';
            section.style.display = 'none';
            return;
        }

        const nowMs = Date.now();
        const active = announcements.filter(a => {
            if (!a || a.isAvailable === false || a.isActive === false) return false;
            if (!a.image || a.image.trim() === '' || a.image.includes('logo.png')) return false;
            if (a.expiry) {
                const expMs = Date.parse(a.expiry);
                if (!Number.isNaN(expMs) && expMs <= nowMs) return false;
            }
            return true;
        });
        if (active.length === 0) {
            if (announcementInterval) {
                clearInterval(announcementInterval);
                announcementInterval = null;
            }
            lastRenderedAnnouncementSig = '';
            section.style.display = 'none';
            return;
        }

        const nextSig = active.map(a => `${a._id || a.id || ''}|${a.displayOrder ?? ''}|${a.image || a.imageUrl || ''}`).join('||');
        if (nextSig === lastRenderedAnnouncementSig && carousel.children.length === active.length) {
            return;
        }
        lastRenderedAnnouncementSig = nextSig;

        if (announcementInterval) {
            clearInterval(announcementInterval);
            announcementInterval = null;
        }
        if (announcementTouchAbort) {
            announcementTouchAbort.abort();
            announcementTouchAbort = null;
        }

        let slidesHtml = '';
        let dotsHtml = '';

        active.forEach((item, index) => {
            const imgUrl = resolveAssetUrl(item.image || item.imageUrl);
            slidesHtml += `
                <div class="announcement-slide" style="flex: 0 0 100%; width: 100%; min-width: 100%; max-width: 100%; box-sizing: border-box; text-align: center; padding: 0 6px;">
                    <div style="width: 100%; max-width: 760px; margin: 0 auto; border-radius: 14px; overflow: hidden; border: 1.5px solid rgba(249, 115, 22, 0.4); box-shadow: 0 10px 30px rgba(0,0,0,0.6); background: #0c0c0e;">
                        <img src="${imgUrl}" alt="${item.title ? String(item.title).replace(/"/g, '&quot;') : 'Announcement'}" style="width: 100%; max-width: 100%; height: auto; max-height: 450px; object-fit: contain; display: block; margin: 0 auto;">
                    </div>
                </div>
            `;
            if (active.length > 1) {
                dotsHtml += `<span class="dot ${index === 0 ? 'active' : ''}" data-idx="${index}" style="display:inline-block; width:10px; height:10px; border-radius:50%; background:${index === 0 ? '#f97316' : 'rgba(255,255,255,0.3)'}; margin:0 5px; cursor:pointer; transition:all 0.2s ease;"></span>`;
            }
        });

        carousel.innerHTML = slidesHtml;
        section.style.display = 'block';

        let currentIndex = 0;
        function resetAutoSlide() {
            if (announcementInterval) {
                clearInterval(announcementInterval);
                announcementInterval = null;
            }
            if (active.length > 1) {
                announcementInterval = setInterval(() => {
                    updateSlide(currentIndex + 1);
                }, 4500);
            }
        }

        function updateSlide(idx) {
            currentIndex = ((idx % active.length) + active.length) % active.length;
            carousel.style.transform = `translate3d(-${currentIndex * 100}%, 0, 0)`;
            if (dotsContainer) {
                const dots = dotsContainer.querySelectorAll('.dot');
                dots.forEach((d, i) => {
                    d.style.background = (i === currentIndex) ? '#f97316' : 'rgba(255,255,255,0.3)';
                    d.style.transform = (i === currentIndex) ? 'scale(1.25)' : 'scale(1)';
                });
            }
        }

        updateSlide(0);

        if (dotsContainer) {
            dotsContainer.innerHTML = dotsHtml;
            dotsContainer.querySelectorAll('.dot').forEach((dot, idx) => {
                dot.addEventListener('click', (e) => {
                    e.stopPropagation();
                    updateSlide(idx);
                    resetAutoSlide();
                });
            });
        }

        const containerEl = section.querySelector('.announcement-container');
        if (containerEl) {
            const existingPrev = document.getElementById('announcement-prev-btn');
            const existingNext = document.getElementById('announcement-next-btn');
            if (existingPrev) existingPrev.remove();
            if (existingNext) existingNext.remove();

            if (active.length > 1) {
                const arrowBase = 'position:absolute; top:45%; transform:translateY(-50%); background:rgba(12,12,14,0.72); color:#fff; border:1px solid rgba(249,115,22,0.45); width:34px; height:34px; border-radius:50%; cursor:pointer; font-size:15px; font-weight:800; z-index:12; display:flex; align-items:center; justify-content:center; backdrop-filter:blur(4px);';
                const prevBtn = document.createElement('button');
                prevBtn.id = 'announcement-prev-btn';
                prevBtn.type = 'button';
                prevBtn.setAttribute('aria-label', 'Previous banner');
                prevBtn.innerHTML = '&#10094;';
                prevBtn.style.cssText = `${arrowBase} left:14px;`;
                prevBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    updateSlide(currentIndex - 1);
                    resetAutoSlide();
                });

                const nextBtn = document.createElement('button');
                nextBtn.id = 'announcement-next-btn';
                nextBtn.type = 'button';
                nextBtn.setAttribute('aria-label', 'Next banner');
                nextBtn.innerHTML = '&#10095;';
                nextBtn.style.cssText = `${arrowBase} right:14px;`;
                nextBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    updateSlide(currentIndex + 1);
                    resetAutoSlide();
                });

                containerEl.appendChild(prevBtn);
                containerEl.appendChild(nextBtn);
            }
        }

        // Single clean Touch Swipe Navigation for mobile (no duplicate listeners across refreshes)
        announcementTouchAbort = new AbortController();
        let touchStartX = 0;
        let touchEndX = 0;
        carousel.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
        }, { passive: true, signal: announcementTouchAbort.signal });

        carousel.addEventListener('touchend', (e) => {
            if (active.length <= 1) return;
            touchEndX = e.changedTouches[0].screenX;
            if (touchStartX - touchEndX > 45) {
                updateSlide(currentIndex + 1);
                resetAutoSlide();
            } else if (touchEndX - touchStartX > 45) {
                updateSlide(currentIndex - 1);
                resetAutoSlide();
            }
        }, { passive: true, signal: announcementTouchAbort.signal });

        resetAutoSlide();
    }

    let isMenuExpanded = false;
    let initialBestsellers = [];
    let currentFilteredData = [];
    let currentDietaryFilter = 'all';
    let currentLocationFilter = 'all'; // 'all' | 'cloud' | 'outlet'

    let CATEGORY_ORDER = [
        "Star Special", "Littiwale Mega Feast", "Littiwale Meal for One", "Littiwale Rice Bowl Combos",
        "Tiffin Specials", "Momos", "Pizza", "Sandwiches", "Maggi", "Pasta",
        "Soup", "Starters", "Noodles/Rice", "Main Course", "Breads", "Thali",
        "Parathas", "Daily Meal Specials", "Drinks", "Extras"
    ];

    function applyLiveCategories(apiCategories, { skipRender = false } = {}) {
        if (!apiCategories || !Array.isArray(apiCategories) || apiCategories.length === 0) return;
        window.liveCategories = apiCategories;
        const activeCats = apiCategories
            .filter(c => !c.parentId && c.isAvailable !== false && c.isActive !== false)
            .sort((a, b) => (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0))
            .map(c => c.name);
        if (activeCats.length > 0) {
            CATEGORY_ORDER = activeCats;
            if (isMenuDataLoaded && !skipRender) {
                initMenuDisplay();
            }
        }
    }

    async function loadLiveCoupons() {
        try {
            const apiCoupons = await fetchWithTimeout(`${ADMIN_API_BASE_URL}/coupons`, 5000);
            if (apiCoupons && Array.isArray(apiCoupons) && apiCoupons.length > 0) {
                availableCoupons = apiCoupons.map(c => ({
                    code: c.code,
                    type: c.discountType === 'percentage' ? 'PERCENT' : 'FLAT',
                    discount: Number(c.discountValue) || 0,
                    discountPercent: Number(c.discountValue) || 0,
                    maxDiscount: Number(c.discountValue) || 0,
                    minOrder: Number(c.minOrderValue) || 0,
                    active: c.isActive !== false
                }));
                window.liveCoupons = availableCoupons;
                return availableCoupons;
            }
        } catch (e) {
            console.error("Error loading coupons from Admin API:", e);
        }
        return availableCoupons || [];
    }

    function getCloudMenuItems() {
        return (menuData || []).filter(item => {
            const avail = (item.availability || item.locationAvailability || 'both').toLowerCase();
            const isCloudAvailable = avail === 'both' || avail.includes('cloud');
            const catLower = (item.category || '').toLowerCase();
            const isDealOrPromo = catLower.includes('craziest deal') || catLower === 'craziest deals of the hour' || item.isCraziestDeal === true;
            return isCloudAvailable && !isDealOrPromo;
        });
    }

    const EXCLUDED_POPULAR_CATEGORIES = new Set([
        'roti shoti', 'breads', 'bread', 'extras', 'add-ons', 'addons'
    ]);
    const EXCLUDED_POPULAR_DISH_NAMES = new Set([
        'tawa roti', 'laccha paratha', 'lacha paratha', '1 makki di roti', 'makke di roti', 'makki di roti',
        'butter naan', 'aloo paratha', 'gobi paratha', 'paneer paratha',
        'garam gobi gully paratha', 'punjabi patiala aloo paratha', 'dil se paneer paratha',
        'cheesy corn chulbuli paratha', 'littiwale loaded paratha',
        'dahi', 'rice', 'plain rice', 'sabzi', 'buttermilk', 'raita', 'papad', 'chutney', 'green chutney', 'chakuli pitha'
    ]);

    function isGroupInStock(g) {
        if (!g) return false;
        const v = g.variants || {};
        const cvs = Array.isArray(g.customVariants) ? g.customVariants : [];
        if (cvs.length) return cvs.some(c => c.inStock !== false);
        const list = [v.standard, v.half, v.full, v.opt1, v.opt2].filter(Boolean);
        return list.length > 0 && list.some(x => x.inStock !== false);
    }

    function getGroupAllCandidateIds(g) {
        if (!g) return [];
        const v = g.variants || {};
        const ids = [];
        [v.standard, v.half, v.full, v.opt1, v.opt2].filter(Boolean).forEach(item => {
            if (item._id) ids.push(String(item._id));
            if (item.id) ids.push(String(item.id));
        });
        if (g.numericId) ids.push(String(g.numericId));
        return ids;
    }

    function isGroupEligibleForPopularDishes(g) {
        if (!g || !isGroupInStock(g)) return false;
        const catLower = String(g.category || '').trim().toLowerCase();
        if (catLower.includes('craziest deal') || catLower.includes('deal')) return false;
        if (EXCLUDED_POPULAR_CATEGORIES.has(catLower)) return false;

        const norm = (g.name || getNormalizedName(g.displayName || '')).replace(/\s+/g, ' ').trim().toLowerCase();
        if (!norm || EXCLUDED_POPULAR_DISH_NAMES.has(norm)) return false;

        const v = g.variants || {};
        const list = [v.standard, v.half, v.full, v.opt1, v.opt2].filter(Boolean);
        const anyCloud = list.some(it => {
            const avail = String(it.availability || it.locationAvailability || 'both').toLowerCase();
            return avail === 'both' || avail.includes('cloud');
        });
        return anyCloud;
    }

    function getGroupMinPrice(g) {
        if (!g) return 0;
        if (Array.isArray(g.customVariants) && g.customVariants.length > 0) {
            const prices = g.customVariants.map(v => Number(v.price) || 0).filter(p => p >= 0);
            if (prices.length) return Math.min(...prices);
        }
        const v = g.variants || {};
        const variantPrices = [v.standard, v.half, v.full, v.opt1, v.opt2]
            .filter(Boolean)
            .map(it => Number(it.price) || 0);
        if (variantPrices.length) return Math.min(...variantPrices);
        return Number(g.price) || 0;
    }

    function fisherYatesShuffleClient(arr) {
        const copy = Array.isArray(arr) ? [...arr] : [];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }

    function getPopularRandomGroups(poolGroups, maxCount = 6) {
        const list = Array.isArray(poolGroups) ? poolGroups : [];
        if (list.length === 0) return [];
        const eligible = list.filter(isGroupEligibleForPopularDishes);
        if (eligible.length === 0) return [];

        const serverItems = Array.isArray(window.lwPopularSelection?.items) ? window.lwPopularSelection.items : [];
        const picked = [];
        const seenKeys = new Set();

        // 1. Honor server's 1-hour randomized 2-spotlight + 4-old selection while validating local eligibility & stock
        serverItems.forEach(entry => {
            if (picked.length >= maxCount) return;
            const targetId = String(entry?._id || entry?.id || '');
            const targetNorm = (entry?.norm || getNormalizedName(entry?.name || '')).replace(/\s+/g, ' ').trim();
            const match = eligible.find(g => {
                if (targetId && getGroupAllCandidateIds(g).includes(targetId)) return true;
                const gNorm = (g.name || getNormalizedName(g.displayName || '')).replace(/\s+/g, ' ').trim();
                return targetNorm && gNorm === targetNorm;
            });
            if (match && !seenKeys.has(match.groupKey)) {
                seenKeys.add(match.groupKey);
                picked.push(match);
            }
        });

        // 2. If server response hasn't landed yet or fewer than maxCount matched cleanly, run safe disjoint 2+4 random fallback without duplicates
        if (picked.length === 0) {
            const overrideCfg = window.lwFeaturedOverrideConfig;
            const overrideActive = isClientFeaturedOverrideActive(overrideCfg);
            let spotlightPool = [];
            if (overrideActive && overrideCfg.includeInPopularPool !== false) {
                const priorityIdSet = new Set(overrideCfg.priorityProductIds.map(String));
                spotlightPool = eligible.filter(g => getGroupAllCandidateIds(g).some(id => priorityIdSet.has(id)));
            } else {
                spotlightPool = [...eligible].sort((a, b) => {
                    const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
                    const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
                    if (tb !== ta) return tb - ta;
                    return (Number(b.numericId) || 0) - (Number(a.numericId) || 0);
                }).slice(0, 6);
            }
            const spotlightKeys = new Set(spotlightPool.map(g => g.groupKey));
            const oldPool = eligible.filter(g => !spotlightKeys.has(g.groupKey));

            const pickNew = fisherYatesShuffleClient(spotlightPool).slice(0, 2);
            const pickOld = fisherYatesShuffleClient(oldPool).slice(0, 4);
            [...pickNew, ...pickOld].forEach(g => {
                if (picked.length < maxCount && g && !seenKeys.has(g.groupKey)) {
                    seenKeys.add(g.groupKey);
                    picked.push(g);
                }
            });
        }
        return picked.sort((a, b) => getGroupMinPrice(a) - getGroupMinPrice(b));
    }

    function getNewArrivalsGroups(poolGroups, maxCount = 6) {
        const list = Array.isArray(poolGroups) ? [...poolGroups] : [];
        const inStockList = list.filter(g => {
            if (!isGroupInStock(g)) return false;
            const catLower = String(g.category || '').trim().toLowerCase();
            return !catLower.includes('craziest deal');
        });
        const sortedByDate = [...inStockList].sort((a, b) => {
            const ta = a && a.createdAt ? Date.parse(a.createdAt) : 0;
            const tb = b && b.createdAt ? Date.parse(b.createdAt) : 0;
            const validA = Number.isFinite(ta) ? ta : 0;
            const validB = Number.isFinite(tb) ? tb : 0;
            if (validB !== validA) return validB - validA;
            const na = Number(a && (a.numericId || a.id || a._id)) || 0;
            const nb = Number(b && (b.numericId || b.id || b._id)) || 0;
            return nb - na;
        });

        const picked = [];
        const seenKeys = new Set();
        const overrideCfg = window.lwFeaturedOverrideConfig;

        if (isClientFeaturedOverrideActive(overrideCfg)) {
            overrideCfg.priorityProductIds.forEach(pid => {
                if (picked.length >= maxCount) return;
                const cleanPid = String(pid || '').trim();
                const match = inStockList.find(g => getGroupAllCandidateIds(g).includes(cleanPid));
                if (match && !seenKeys.has(match.groupKey)) {
                    seenKeys.add(match.groupKey);
                    picked.push(match);
                }
            });
        }

        for (const g of sortedByDate) {
            if (picked.length >= maxCount) break;
            if (g.groupKey && !seenKeys.has(g.groupKey)) {
                seenKeys.add(g.groupKey);
                picked.push(g);
            }
        }
        return picked.sort((a, b) => getGroupMinPrice(a) - getGroupMinPrice(b));
    }

    let lastQuickCatsSig = '';
    let quickCatsScrollerWired = false;

    function updateQuickCatsScrollArrows() {
        const strip = document.getElementById('home-quick-cats-strip');
        const prevBtn = document.getElementById('quick-cats-prev');
        const nextBtn = document.getElementById('quick-cats-next');
        if (!strip || !prevBtn || !nextBtn) return;

        const maxScroll = Math.max(0, strip.scrollWidth - strip.clientWidth);
        const atStart = strip.scrollLeft <= 6;
        const atEnd = maxScroll <= 6 || strip.scrollLeft >= maxScroll - 6;

        prevBtn.disabled = atStart;
        prevBtn.classList.toggle('is-disabled', atStart);
        nextBtn.disabled = atEnd;
        nextBtn.classList.toggle('is-disabled', atEnd);
    }

    function wireQuickCatsScroller() {
        const strip = document.getElementById('home-quick-cats-strip');
        const prevBtn = document.getElementById('quick-cats-prev');
        const nextBtn = document.getElementById('quick-cats-next');
        if (!strip || !prevBtn || !nextBtn) return;

        if (!quickCatsScrollerWired) {
            quickCatsScrollerWired = true;
            prevBtn.addEventListener('click', () => {
                const step = Math.max(220, Math.round(strip.clientWidth * 0.65));
                strip.scrollBy({ left: -step, behavior: 'smooth' });
            });
            nextBtn.addEventListener('click', () => {
                const step = Math.max(220, Math.round(strip.clientWidth * 0.65));
                strip.scrollBy({ left: step, behavior: 'smooth' });
            });
            strip.addEventListener('scroll', updateQuickCatsScrollArrows, { passive: true });
            window.addEventListener('resize', updateQuickCatsScrollArrows);
        }
        requestAnimationFrame(updateQuickCatsScrollArrows);
    }

    function renderHomeQuickCategories(groups) {
        const strip = document.getElementById('home-quick-cats-strip');
        if (!strip) return;

        const list = Array.isArray(groups) ? groups : [];
        const catsPresent = new Set(list.map(g => g.category).filter(Boolean));
        const orderedCats = [...new Set([...CATEGORY_ORDER, ...catsPresent])].filter(c => catsPresent.has(c));

        const SIGNATURE_CATEGORY_DISH = {
            'littiwale ke top hits': ['authentic bihari litti chokha', 'kashmiri style gully chicken laham', 'patna style chick-a-litti delight'],
            'thali mein khushiyaan': ['chicken thali', 'paneer thali', 'veg thali'],
            'combo wombo': ['littiwale mega feast', 'meals for one - chicken fried rice', 'bhook lagi hai boss'],
            'chawal pe charcha': ['rajma chawal', 'chole chawal', 'kadhi chawal'],
            'abhi toh party shuru hui hai': ['chilly chicken', 'chilly paneer', 'veg manchurian'],
            'asli desi daawat': ['chicken champaran', 'paneer butter masala', 'dal makhani'],
            'roti shoti': ['laccha paratha', 'littiwale loaded paratha', 'dil se paneer paratha'],
            'fried rice aur noodles ka nasha': ['chicken fried rice', 'mix non veg noodles', 'veg noodles'],
            'cheesy affairs': ['chicken pizza', 'veg pizza', 'white sauce pasta'],
            'momos': ['kurkure veg momo', 'steam paneer momo', 'steam veg momo'],
            'sandwich ka scene': ['chicken clubbed sandwich', 'corn cheese sandwich', 'cheese veg grilled sandwich'],
            'sip karo, sukoon pao': ['veg manchow soup', 'chicken hot n sour soup'],
            'aaj kuch thanda ho jaye': ['cold coffee', 'mango shake', 'oreo shake'],
            'kuch meetha ho jaye!': ['special thandi shahi kheer', 'gajar ka halwa'],
            'bas 2 minute wali maggi': ['cheese maggie', 'veg maggie'],
            'tiffin specials': ['chole bhature', 'dahi bara aloo dum', 'idli'],
            'parathas': ['paneer paratha', 'aloo paratha']
        };

        const usedImages = new Set();
        const tryClaimImage = (imgUrl) => {
            const url = String(imgUrl || '').trim();
            if (!url || url.includes('logo.png')) return '';
            const normKey = url.split('?')[0].toLowerCase();
            if (usedImages.has(normKey)) return '';
            usedImages.add(normKey);
            return url;
        };

        const pickDistinctFromPool = (candidates) => {
            for (const cand of candidates) {
                const resolved = resolveAssetUrl(cand.image, cand.displayName);
                const claimed = tryClaimImage(resolved);
                if (claimed) return claimed;
            }
            for (const cand of candidates) {
                const resolved = resolveAssetUrl(cand.image, cand.displayName);
                if (resolved && !resolved.includes('logo.png')) return resolved;
            }
            return 'images/logo.png';
        };

        const pickCatThumb = (catName) => {
            const catItems = list.filter(g => g.category === catName && g.image);
            const sigPrefs = SIGNATURE_CATEGORY_DISH[String(catName || '').toLowerCase()] || [];
            const prioritized = [];
            sigPrefs.forEach(pref => {
                const found = catItems.find(g => String(g.displayName || g.name || '').toLowerCase().includes(pref));
                if (found && !prioritized.includes(found)) prioritized.push(found);
            });
            catItems.forEach(g => { if (!prioritized.includes(g)) prioritized.push(g); });
            return pickDistinctFromPool(prioritized);
        };

        // Claim category signature thumbnails first so Popular/New Arrivals never steal Top Hits' Litti or Desserts' Halwa
        const catThumbMap = {};
        orderedCats.forEach(cat => {
            catThumbMap[cat] = pickCatThumb(cat);
        });

        const newArrivalsList = getNewArrivalsGroups(list, 6);
        const newArrivalThumb = pickDistinctFromPool(newArrivalsList.length ? newArrivalsList : list);

        const popularGroupsList = getPopularRandomGroups(list, 6);
        const popThumb = pickDistinctFromPool(popularGroupsList.length ? popularGroupsList : list);

        const cards = [
            { href: '/menu', img: 'images/logo.png', label: 'All Menu' },
            { href: '/menu#cat-new-arrivals', img: newArrivalThumb, label: '✨ New Arrivals' },
            { href: '/#best-seller', img: popThumb, label: '🔥 Popular' }
        ];

        orderedCats.forEach(cat => {
            const slug = 'cat-' + cat.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
            cards.push({
                href: `/menu#${slug}`,
                img: catThumbMap[cat] || 'images/logo.png',
                label: cat
            });
        });

        const sig = cards.map(c => `${c.href}:${c.label}:${c.img}`).join('|');
        if (sig === lastQuickCatsSig) {
            wireQuickCatsScroller();
            return;
        }
        lastQuickCatsSig = sig;

        strip.innerHTML = cards.map(c => {
            const safeLabel = String(c.label || '').replace(/"/g, '&quot;');
            const safeImg = String(c.img || 'images/logo.png').replace(/"/g, '&quot;');
            return `
                <a href="${c.href}" class="home-quick-cat-card" title="Browse ${safeLabel}">
                    <div class="home-quick-cat-thumb-wrap">
                        <img src="${safeImg}" alt="${safeLabel}" loading="lazy" onerror="this.src='images/logo.png'">
                    </div>
                    <span class="home-quick-cat-label">${c.label}</span>
                </a>
            `;
        }).join('');

        wireQuickCatsScroller();
    }

    let lastMenuRenderSignature = '';
    function isDedicatedMenuPagePath() {
        const p = window.location.pathname || '';
        return p.includes('menu.html') || p.endsWith('/menu') || p.endsWith('/menu/') || document.body.classList.contains('menu-page');
    }
    function buildMenuRenderSignature(overrideMode) {
        const mode = overrideMode || (window.location.pathname.includes('outlet-menu') ? 'outlet' : (isDedicatedMenuPagePath() ? 'menu' : 'home'));
        const items = (menuData && menuData.length) ? menuData : (typeof initialBestsellers !== 'undefined' ? initialBestsellers : []);
        const menuSig = items.map(it => `${it._id || it.id || ''}:${it.name || ''}:${it.price || 0}:${it.inStock !== false ? 1 : 0}:${(it.options || []).length}`).join('|');
        const ov = window.lwFeaturedOverrideConfig || {};
        const ovSig = `${isClientFeaturedOverrideActive(ov) ? 1 : 0}:${(ov.priorityProductIds || []).join(',')}`;
        const catSig = Array.isArray(window.lwLiveCategories) ? window.lwLiveCategories.map(c => `${c.name}:${c.displayOrder ?? c.order ?? 999}`).join(',') : '';
        const popSig = mode === 'home' && Array.isArray(window.lwPopularSelection?.items)
            ? window.lwPopularSelection.items.map(i => i._id || i.id || i.name).join(',')
            : '';
        return `${mode}##${ovSig}##${catSig}##${popSig}##${menuSig}`;
    }

    function initMenuDisplay(options = {}) {
        const path = window.location.pathname;
        const isFullMenuPage = isDedicatedMenuPagePath();
        const isOutletMenuPage = path.includes('outlet-menu');
        const nextSig = buildMenuRenderSignature(isOutletMenuPage ? 'outlet' : (isFullMenuPage ? 'menu' : 'home'));
        if (!options.force && nextSig && nextSig === lastMenuRenderSignature) {
            return;
        }
        lastMenuRenderSignature = nextSig;

        if (isOutletMenuPage) {
            renderOutletMenuPage(menuData);
            return;
        }

        if (isFullMenuPage) {
            isMenuExpanded = true;
            const cloudOnlyMenu = getCloudMenuItems();
            currentFilteredData = cloudOnlyMenu;
            if (categoryFilters) categoryFilters.style.display = 'flex';

            setupFilters(cloudOnlyMenu);
            renderMenu(cloudOnlyMenu);

            // Hide the "View Full Menu" button on the dedicated menu page
            const toggleContainer = document.getElementById('menu-toggle-container');
            if (toggleContainer) toggleContainer.style.display = 'none';
        } else {
            const itemsPool = (menuData && Array.isArray(menuData) && menuData.length > 0) ? menuData : initialBestsellers;
            if (itemsPool && itemsPool.length > 0) {
                const availableCloudItems = itemsPool.filter(item => {
                    const isInStock = item.inStock !== false;
                    const avail = (item.availability || item.locationAvailability || 'both').toLowerCase();
                    const isCloudAvailable = avail === 'both' || avail.includes('cloud');
                    const catLower = (item.category || '').toLowerCase();
                    const nameLower = (item.name || '').toLowerCase();
                    const isDealOrPromo = catLower.includes('deal') || catLower.includes('craziest') || nameLower.includes('khila de') || nameLower.includes('diet bhool') || nameLower.includes('bhook lagi');
                    return isInStock && isCloudAvailable && !isDealOrPromo;
                });

                // Group all available items into complete variant groups and pick randomized Popular Dishes + New Arrivals
                const allCloudGroups = Object.values(buildMenuGrouping(availableCloudItems));
                renderHomeQuickCategories(allCloudGroups);
                const popularGroups = getPopularRandomGroups(allCloudGroups, 6);
                renderBestSellers(popularGroups);
                const newArrivalGroups = getNewArrivalsGroups(allCloudGroups, 6);
                renderNewArrivals(newArrivalGroups);
            }
        }
    }

    // =========================================================================
    // SMART DEALS ENGINE
    // =========================================================================
    const DEAL_NAMES = [
        "Kuch bhi khila de 😭",
        "Tera jo mann wo khila de 😏",
        "Aaj diet bhool ja 😈",
        "Bhook lagi hai boss 🔥",
        "Pet bhar combo 💀"
    ];

    function generateSmartDeals() {
        const dealsSection = document.getElementById('craziest-deals-section');
        if (dealsSection) dealsSection.style.display = 'none';
        return;
        const dealsGrid = document.getElementById('deals-grid');
        if (!dealsSection || !dealsGrid) return;

        // Priority 1: Check if admin configured custom Craziest Deals exist in DB
        const dbDeals = (menuData || []).filter(item => {
            const cat = (item.category || '').toLowerCase();
            return cat === 'craziest deals of the hour' || cat.includes('craziest deal') || item.isCraziestDeal === true;
        });

        if (dbDeals && dbDeals.length > 0) {
            renderConfiguredDeals(dbDeals, dealsGrid);
            dealsSection.style.display = 'block';
            return;
        }

        // Priority 2: Auto-Generated Hourly Smart Deals Pool
        const now = new Date();
        const hourStr = now.toDateString() + '_' + now.getHours();
        const storedDate = localStorage.getItem('littiWaleDealsDateHour');
        let smartDeals = [];

        if (storedDate === hourStr) {
            const raw = localStorage.getItem('littiWaleDealsData');
            if (raw) {
                try {
                    smartDeals = JSON.parse(raw);
                } catch (e) { }
            }
        }

        if (!smartDeals || smartDeals.length === 0) {
            const pool = menuData.filter(item => {
                const catLower = (item.category || '').toLowerCase();
                const nameLower = (item.name || '').toLowerCase();
                if (catLower.includes('thali') || catLower.includes('combo')) return false;
                if (nameLower.includes('thali') || nameLower.includes('combo')) return false;
                if (catLower.includes('deal') || catLower.includes('craziest')) return false;
                return true;
            });

            if (pool.length < 4) return;

            const numDeals = Math.min(pool.length, Math.floor(Math.random() * 3) + 3); // 3 to 5
            smartDeals = [];

            const shuffledNames = [...DEAL_NAMES].sort(() => 0.5 - Math.random());

            for (let i = 0; i < numDeals; i++) {
                const i1 = pool[Math.floor(Math.random() * pool.length)];
                let i2 = pool[Math.floor(Math.random() * pool.length)];

                let retries = 0;
                while (retries < 10 && (i1.id === i2.id || (i1.category === i2.category && i1.category !== 'Pizza' && i1.category !== 'Sandwiches'))) {
                    i2 = pool[Math.floor(Math.random() * pool.length)];
                    retries++;
                }

                const price1 = i1.price || i1.full || i1.half || 100;
                const price2 = i2.price || i2.full || i2.half || 100;
                const origTotal = price1 + price2;

                const marginPercent = Math.floor(Math.random() * 11) + 5;
                let finalPrice = Math.floor(origTotal * (1 + (marginPercent / 100)));
                finalPrice = Math.floor(finalPrice / 10) * 10 + 9;

                if (finalPrice <= origTotal) {
                    finalPrice = Math.floor(origTotal) + 9;
                }

                const fakeMargin = Math.floor(Math.random() * 21) + 25;
                const fakePrice = Math.floor(origTotal * (1 + (fakeMargin / 100)));

                smartDeals.push({
                    id: 'deal_' + Date.now() + '_' + i,
                    title: shuffledNames[i % shuffledNames.length],
                    item1: i1,
                    item2: i2,
                    price1: price1,
                    price2: price2,
                    finalPrice: finalPrice,
                    fakePrice: fakePrice
                });
            }
            localStorage.setItem('littiWaleDealsDateHour', hourStr);
            localStorage.setItem('littiWaleDealsData', JSON.stringify(smartDeals));
        }

        renderSmartDeals(smartDeals, dealsGrid);
        dealsSection.style.display = 'block';
    }

    function renderConfiguredDeals(deals, grid) {
        grid.innerHTML = '';
        deals.forEach(deal => {
            const card = document.createElement('div');
            card.className = 'menu-card';
            card.style.background = 'linear-gradient(145deg, #1f1f1f, #141414)';
            card.style.border = '1px solid var(--primary-color)';

            const origPrice = Number(deal.originalPrice || 0);
            const dealPrice = Number(deal.price || 0);
            const discountPct = (origPrice > dealPrice && origPrice > 0) ? Math.round(((origPrice - dealPrice) / origPrice) * 100) : 0;
            const savings = origPrice > dealPrice ? (origPrice - dealPrice) : 0;
            const dealNote = deal.note || deal.description || 'Special Chef Discount Combo';
            const dealImage = (deal.image && deal.image !== 'images/logo.png' && !deal.image.endsWith('.webp'))
                ? deal.image
                : getDealImage(deal.name);
            const safeAddCall = `window.addDealToCart('${deal._id || deal.id}', '${(deal.name || '').replace(/'/g, "\\'")}', ${dealPrice}, ${origPrice || dealPrice}, '${dealNote.replace(/'/g, "\\'")}', '${dealImage}');`;

            card.innerHTML = `
                <div class="menu-img-container image-wrapper" style="position:relative;">
                    <img src="${dealImage}" class="menu-img" loading="lazy" onerror="this.src='images/logo.png'">
                    ${discountPct > 0 ? `
                    <div style="position:absolute; top:10px; right:10px; background:linear-gradient(135deg, #ef4444, #dc2626); color:#fff; font-size:11px; font-weight:800; padding:4px 8px; border-radius:6px; box-shadow:0 4px 10px rgba(0,0,0,0.5);">
                        🔥 ${discountPct}% OFF
                    </div>
                    ` : ''}
                </div>
                <div class="menu-details menu-card-content">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                        <span style="font-size: 0.8rem; color: #facc15; font-weight: 800; text-transform:uppercase; letter-spacing:0.5px;">🔥 CRAZIEST DEAL</span>
                        ${savings > 0 ? `<span style="font-size:0.75rem; color:#4ade80; font-weight:700; background:rgba(34,197,94,0.12); padding:2px 6px; border-radius:4px;">Save ₹${savings}</span>` : ''}
                    </div>
                    <div class="menu-title-row" style="margin-bottom: 5px;">
                        <h3 class="menu-title menu-card-title">${deal.name}</h3>
                    </div>
                    <p class="menu-desc" style="font-size: 0.9rem; color: var(--text-secondary); margin-bottom: 10px; line-height:1.4;">
                        ${dealNote}
                    </p>
                    <div class="menu-title-row" style="margin-bottom:12px;">
                        <div style="display:flex; align-items:baseline; gap:8px;">
                            <span class="menu-price" style="font-size: 1.35rem; color:#4ade80; font-weight:900;">₹${dealPrice}</span>
                            ${origPrice > dealPrice ? `<span style="text-decoration: line-through; color: #94a3b8; font-size: 0.95rem;">₹${origPrice}</span>` : ''}
                        </div>
                    </div>
                    <div class="button-wrapper">
                        <button class="add-to-cart-btn add-to-cart" onclick="${safeAddCall}">Grab this Deal 🛒</button>
                    </div>
                </div>
            `;
            grid.appendChild(card);
        });
    }

    function renderSmartDeals(deals, grid) {
        grid.innerHTML = '';
        deals.forEach(deal => {
            const card = document.createElement('div');
            card.className = 'menu-card';
            card.style.background = 'linear-gradient(145deg, #1f1f1f, #141414)';
            card.style.border = '1px solid var(--primary-color)';

            const noteText = `Includes: ${deal.item1.name} + ${deal.item2.name}`.replace(/'/g, "\\'");
            const dealImage = getDealImage(deal.title);
            const safeAddCall = `window.addDealToCart('${deal.id}', '${deal.title.replace(/'/g, "\\'")}', ${deal.finalPrice}, ${deal.fakePrice}, '${noteText}', '${dealImage}');`;

            card.innerHTML = `
                <div class="menu-img-container image-wrapper">
                    <img src="${dealImage}" class="menu-img" loading="lazy" onerror="this.src='images/logo.png'">
                </div>
                <div class="menu-details menu-card-content">
                    <div style="font-size: 0.85rem; color: #facc15; font-weight: bold; margin-bottom:5px;">HOURLY DEAL</div>
                    <div class="menu-title-row" style="margin-bottom: 5px;">
                        <h3 class="menu-title menu-card-title">${deal.title}</h3>
                    </div>
                    <p class="menu-desc" style="font-size: 0.95rem; color: var(--text-secondary); margin-bottom: 10px;">
                        Includes: <strong>${deal.item1.name}</strong> + <strong>${deal.item2.name}</strong>
                    </p>
                    <div class="menu-title-row">
                        <div>
                            <span style="text-decoration: line-through; color: #888; margin-right: 5px; font-size: 0.9rem;">₹${deal.fakePrice}</span>
                            <span class="menu-price" style="font-size: 1.3rem;">₹${deal.finalPrice}</span>
                        </div>
                    </div>
                    <div class="button-wrapper">
                        <button class="add-to-cart-btn add-to-cart" onclick="${safeAddCall}">Grab this Deal</button>
                    </div>
                </div>
            `;

            grid.appendChild(card);
        });
    }
    // =========================================================================

    function setupExpandButton() {
        // Obsolete for Best Seller section, button is now static in HTML
    }

    function createMenuCard(group) {
        const card = document.createElement('div');
        card.className = 'menu-card';

        let btnHtml = '';
        const itemImg = group.image;
        const customVariants = group.customVariants || [];

        let allOutOfStock = true;
        const isOutletView = (typeof currentLocationFilter !== 'undefined' && currentLocationFilter === 'outlet');

        // Case 1: Dual Variants (Half & Full, or Option 1 & Option 2 like Sweet / Salted)
        const v1 = group.variants.half || group.variants.opt1;
        const v2 = group.variants.full || group.variants.opt2;
        const v1Label = group.variants.half ? 'Half' : (group.variants.opt1?.label || 'Option 1');
        const v2Label = group.variants.full ? 'Full' : (group.variants.opt2?.label || 'Option 2');

        if (v1 && v2) {
            const v1InStock = isOutletView ? false : v1.inStock;
            const v2InStock = isOutletView ? false : v2.inStock;

            if (v1InStock !== false || v2InStock !== false) {
                allOutOfStock = false;
            }

            // Variants for descriptions with robust fallback across variants
            const sharedDesc = (group.description && group.description !== 'nan' && group.description !== 'undefined' && group.description.trim() !== '')
                ? group.description
                : ((v2 && v2.description && v2.description !== 'nan' && v2.description !== 'undefined' && v2.description.trim() !== '')
                    ? v2.description
                    : ((v1 && v1.description && v1.description !== 'nan' && v1.description !== 'undefined' && v1.description.trim() !== '') ? v1.description : ""));

            const v1Desc = (v1 && v1.description && v1.description !== 'nan' && v1.description !== 'undefined' && v1.description.trim() !== '') ? v1.description : sharedDesc;
            const v2Desc = (v2 && v2.description && v2.description !== 'nan' && v2.description !== 'undefined' && v2.description.trim() !== '') ? v2.description : sharedDesc;

            // Base ID for the description container
            const baseId = v1.id.replace(/-half|_half|-opt1/g, '');

            const v1Controls = v1InStock === false
                ? (isOutletView
                    ? `<span style="color:#ef4444; font-weight:bold; font-size:0.75rem; padding:4px 0; display:block; text-align:center;">Not at Outlet</span>`
                    : `<span style="color:#ef4444; font-weight:bold; font-size:0.85rem; padding:4px 0;">Out of stock</span>`)
                : `<button class="hf-btn minus" onclick="event.stopPropagation(); updateQuantity('${v1.id}', -1)">-</button>
                   <span class="hf-value" id="hf-val-${v1.id}">0</span>
                   <button class="hf-btn plus" onclick="event.stopPropagation(); addToCart('${v1.id}', '${v1.name.replace(/'/g, "\\'")}', ${v1.price}, '${itemImg}'); if(document.getElementById('desc-${baseId}')) document.getElementById('desc-${baseId}').innerText = '${v1Desc.replace(/'/g, "\\'")}';">+</button>`;

            const v2Controls = v2InStock === false
                ? (isOutletView
                    ? `<span style="color:#ef4444; font-weight:bold; font-size:0.75rem; padding:4px 0; display:block; text-align:center;">Not at Outlet</span>`
                    : `<span style="color:#ef4444; font-weight:bold; font-size:0.85rem; padding:4px 0;">Out of stock</span>`)
                : `<button class="hf-btn minus" onclick="event.stopPropagation(); updateQuantity('${v2.id}', -1)">-</button>
                   <span class="hf-value" id="hf-val-${v2.id}">0</span>
                   <button class="hf-btn plus" onclick="event.stopPropagation(); addToCart('${v2.id}', '${v2.name.replace(/'/g, "\\'")}', ${v2.price}, '${itemImg}'); if(document.getElementById('desc-${baseId}')) document.getElementById('desc-${baseId}').innerText = '${v2Desc.replace(/'/g, "\\'")}';">+</button>`;

            let switchBtn = isOutletView
                ? `<div style="margin-top: 12px; width: 100%;">
                     <button class="add-to-cart-btn" style="background: linear-gradient(135deg, #7c3aed 0%, #a78bfa 100%); color: #fff; border: none; font-weight: 600; box-shadow: 0 4px 15px rgba(124,58,237,0.3); width: 100%; padding: 8px; border-radius: 8px;" onclick="document.querySelector('[data-loc=\\'cloud\\']').click();">
                         ☁️ Check Cloud Kitchen Menu
                     </button>
                   </div>`
                : '';

            btnHtml = `
                <div class="half-full-wrapper">
                    <div class="half-full-box">
                        <div class="hf-label">${v1Label}</div>
                        <div class="hf-price">₹${v1.price}</div>
                        <div class="hf-controls">
                            ${v1Controls}
                        </div>
                    </div>
                    <div class="half-full-box">
                        <div class="hf-label">${v2Label}</div>
                        <div class="hf-price">₹${v2.price}</div>
                        <div class="hf-controls">
                            ${v2Controls}
                        </div>
                    </div>
                </div>
                ${switchBtn}
            `;
        } else if (customVariants.length) {
            allOutOfStock = isOutletView || customVariants.every(option => option.inStock === false);
            const prices = customVariants.map(option => Number(option.price) || 0);
            const minPrice = prices.length ? Math.min(...prices) : 0;
            const effBaseId = (group.variants.standard || customVariants[0]).id.replace(/-variant-\d+|-opt-\d+/g, '');
            const gKey = group.groupKey || group.name;

            if (allOutOfStock) {
                if (isOutletView) {
                    btnHtml = `
                        <div style="width:100%; display: flex; flex-direction: column; gap: 8px;">
                            <div style="color: #ef4444; font-size: 0.85rem; font-weight: bold; text-align: center;">Not available at Physical Outlet</div>
                            <button class="add-to-cart-btn" style="background: linear-gradient(135deg, #7c3aed 0%, #a78bfa 100%); color: #fff; border: none; font-weight: 600; box-shadow: 0 4px 15px rgba(124,58,237,0.3);" onclick="document.querySelector('[data-loc=\\'cloud\\']').click();">
                                ☁️ Check Cloud Kitchen Menu
                            </button>
                        </div>
                    `;
                } else {
                    btnHtml = `
                        <div style="width:100%;">
                            <button class="add-to-cart-btn" style="background:#333; color:#888; border:1px solid #444; cursor:not-allowed;" disabled>Out of stock</button>
                        </div>
                    `;
                }
            } else {
                btnHtml = `
                    <div id="menu-btn-container-${effBaseId}" style="width:100%;">
                        <button id="menu-add-btn-${effBaseId}" class="add-to-cart-btn add-to-cart" onclick="event.stopPropagation(); window.openGroupVariantSheet('${gKey}')">
                            <span class="btn-desktop-text">Add to Cart — ₹${minPrice}</span>
                            <span class="btn-mobile-text">ADD +</span>
                        </button>
                        <div id="menu-qty-ctrl-${effBaseId}" class="menu-qty-ctrl" style="display:none; align-items:center; justify-content:space-between; background:rgba(0,0,0,0.85); border: 1.5px solid #22c55e; border-radius:10px; padding:2px; height: 32px; cursor:pointer;" onclick="event.stopPropagation(); window.openGroupVariantSheet('${gKey}')">
                            <span style="margin:auto; font-weight:800; color:#22c55e; font-size:0.9rem;"><span id="menu-qty-val-${effBaseId}">0</span> in Cart · Options ✎</span>
                        </div>
                    </div>
                `;
                card._mobVariantGroupKey = gKey;
                card._mobVariantBaseId = effBaseId;
            }
        }
        // Case 2: Standard Single Item
        else {
            const item = group.variants.standard || group.variants.half || group.variants.full || group.variants.opt1;
            const effInStock = isOutletView ? false : item.inStock;

            if (effInStock !== false) {
                allOutOfStock = false;
            }

            if (effInStock === false) {
                if (isOutletView) {
                    btnHtml = `
                        <div style="width:100%; display: flex; flex-direction: column; gap: 8px;">
                            <div style="color: #ef4444; font-size: 0.85rem; font-weight: bold; text-align: center;">Not available at Physical Outlet</div>
                            <button class="add-to-cart-btn" style="background: linear-gradient(135deg, #7c3aed 0%, #a78bfa 100%); color: #fff; border: none; font-weight: 600; box-shadow: 0 4px 15px rgba(124,58,237,0.3);" onclick="document.querySelector('[data-loc=\\'cloud\\']').click();">
                                ☁️ Check Cloud Kitchen Menu
                            </button>
                        </div>
                    `;
                } else {
                    btnHtml = `
                        <div style="width:100%;">
                            <button class="add-to-cart-btn" style="background:#333; color:#888; border:1px solid #444; cursor:not-allowed;" disabled>Out of stock</button>
                        </div>
                    `;
                }
            } else {
                // Desktop button HTML (hidden on mobile via CSS .menu-card-actions {display:none})
                btnHtml = `
                    <div id="menu-btn-container-${item.id}" style="width:100%;">
                        <button id="menu-add-btn-${item.id}" class="add-to-cart-btn add-to-cart" onclick="addToCart('${item.id}', '${item.name.replace(/'/g, "\\'")}',${item.price}, '${itemImg}')">
                            <span class="btn-desktop-text">Add to Cart — ₹${item.price}</span>
                            <span class="btn-mobile-text">ADD +</span>
                        </button>
                        <div id="menu-qty-ctrl-${item.id}" class="menu-qty-ctrl" style="display:none; align-items:center; justify-content:space-between; background:rgba(0,0,0,0.85); border: 1.5px solid #22c55e; border-radius:10px; padding:2px; height: 32px;">
                            <button class="qty-btn minus" style="background:transparent; border:none; width:30px; height:100%; font-weight:bold; color:#22c55e; cursor:pointer;" onclick="updateQuantity('${item.id}', -1)">-</button>
                            <span id="menu-qty-val-${item.id}" class="qty-val" style="font-weight:800; color:#ffffff; font-size:0.95rem;">0</span>
                            <button class="qty-btn plus" style="background:#22c55e; border:none; border-radius:6px; width:28px; height:26px; font-weight:bold; color:#000000; cursor:pointer;" onclick="updateQuantity('${item.id}', 1)">+</button>
                        </div>
                    </div>
                `;
                // Store item id for mobile overlay injection after card is built
                card._mobStdItemId = item.id;
                card._mobStdItemName = item.name;
                card._mobStdItemPrice = item.price;
                card._mobStdItemImg = itemImg;
            }
        }

        // Determine Veg/Non-Veg FSSAI Icon
        const baseItem = group.variants.standard || group.variants.half || group.variants.full || group.variants.opt1;
        const combinedText = (group.displayName + " " + (group.description || "")).toLowerCase();
        const isEggless = combinedText.includes("eggless");
        const hasNonVegWords = /chicken|egg|fish|mutton|murgh|seekh|kebab|kabab|keema/.test(combinedText);
        const isNonVeg = baseItem.veg === 'nonveg' || (!isEggless && hasNonVegWords);

        const fssaiIcon = isNonVeg
            ? '<span class="fssai-icon nonveg-icon" title="Non-Veg"><span class="fssai-dot"></span></span>'
            : '<span class="fssai-icon veg-icon" title="Pure Veg"><span class="fssai-dot"></span></span>';

        // Determine 3-Tier Spicy Chilli Icons (Clean Emoji Badge, No Text!)
        const spicyBadge = getSpicyChilliBadge(baseItem, combinedText);

        // Stock Badge
        const stockBadge = allOutOfStock ? '<span class="food-tag out-of-stock-tag">Out of Stock</span>' : '';

        // Determine price display
        let priceDisplay = '';
        if (customVariants.length) {
            const prices = customVariants.map(option => Number(option.price) || 0);
            const minCustomPrice = prices.length ? Math.min(...prices) : 0;
            priceDisplay = `₹${minCustomPrice}`;
        } else if (v1 && v2) {
            priceDisplay = `₹${v1.price} <span style="font-size:0.75rem; color:#94a3b8; font-weight:normal;">(${v1Label})</span> • ₹${v2.price} <span style="font-size:0.75rem; color:#94a3b8; font-weight:normal;">(${v2Label})</span>`;
        } else {
            const stdItem = group.variants.standard || group.variants.half || group.variants.full || group.variants.opt1;
            priceDisplay = `₹${stdItem.price}`;
        }

        // Determine description and baseId for dynamic updates
        const v1Desc = (v1 && v1.description && v1.description !== 'nan' && v1.description !== 'undefined') ? v1.description : "";
        const v2Desc = (v2 && v2.description && v2.description !== 'nan' && v2.description !== 'undefined') ? v2.description : "";

        let currentDesc = v1Desc || v2Desc || group.description || "";
        if (currentDesc === 'nan' || currentDesc === 'undefined') currentDesc = "";

        const baseId = (group.variants.half || group.variants.full || group.variants.opt1 || group.variants.standard).id.replace(/-half|_half|-full|_full|-opt1/g, '');
        const isCustomisable = Boolean((v1 && v2) || customVariants.length > 0);
        const customisableTag = isCustomisable ? '<span class="lw-customisable-hint">customisable</span>' : '';
        const localBundledFallback = (typeof DEFAULT_IMAGE_MAP !== 'undefined' && DEFAULT_IMAGE_MAP[getNormalizedName(group.displayName)])
            ? DEFAULT_IMAGE_MAP[getNormalizedName(group.displayName)]
            : 'images/logo.png';

        card.innerHTML = `
            <div class="menu-img-container image-wrapper">
                <img src="${itemImg}" class="menu-img" loading="lazy" onerror="window.lwOnImgError(this, '${localBundledFallback.replace(/'/g, "\\'")}')">
            </div>
            <div class="menu-details menu-card-content">
                <div class="menu-meta-top">
                    <div class="food-tag-container" style="display:flex; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">${fssaiIcon}${spicyBadge}${stockBadge}</div>
                </div>
                <div class="menu-title-row">
                    <h3 class="menu-title menu-card-title">${group.displayName}</h3>
                </div>
                <div class="menu-price-row">
                    <span class="menu-item-price">${priceDisplay}</span>${customisableTag}
                </div>
                <p class="menu-desc" id="desc-${baseId}">${currentDesc}</p>
            </div>
            <div class="menu-card-actions button-wrapper">
                ${btnHtml}
            </div>
        `;

        // ---- MOBILE OVERLAY BUTTONS (injected inside image container) ----
        const imgContainer = card.querySelector('.menu-img-container');
        if (imgContainer) {
            if (v1 && v2 && !allOutOfStock) {
                // Dual Variants (Half/Full or Options)
                const v1Qty = getCartQty(v1.id);
                const v2Qty = getCartQty(v2.id);
                const totalInCart = v1Qty + v2Qty;
                const gKey = group.groupKey || group.name;

                const mobAddBtn = document.createElement('button');
                mobAddBtn.className = 'mob-add-btn';
                mobAddBtn.id = `mob-add-${baseId}`;
                mobAddBtn.textContent = 'ADD +';

                const mobQty = document.createElement('div');
                mobQty.className = 'mob-qty-ctrl';
                mobQty.id = `mob-qty-${baseId}`;
                mobQty.innerHTML = `
                    <button class="mq-minus sq-btn">−</button>
                    <span class="mq-val">${totalInCart > 0 ? totalInCart : 1}</span>
                    <button class="mq-plus sq-btn">+</button>
                `;

                if (totalInCart > 0) {
                    mobAddBtn.style.display = 'none';
                    mobQty.style.display = 'flex';
                } else {
                    mobAddBtn.style.display = 'flex';
                    mobQty.style.display = 'none';
                }

                mobAddBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    window.openGroupVariantSheet(gKey);
                });
                mobQty.addEventListener('click', (e) => {
                    e.stopPropagation();
                    window.openGroupVariantSheet(gKey);
                });

                imgContainer.appendChild(mobAddBtn);
                imgContainer.appendChild(mobQty);

            } else if (card._mobVariantGroupKey && !allOutOfStock) {
                // Custom Variants / Choices / Options
                const gKey = card._mobVariantGroupKey;
                const baseId = card._mobVariantBaseId;
                let totalInCart = 0;
                customVariants.forEach(cv => {
                    totalInCart += getCartQty(cv.id) || 0;
                });

                const mobAddBtn = document.createElement('button');
                mobAddBtn.className = 'mob-add-btn';
                mobAddBtn.id = `mob-add-${baseId}`;
                mobAddBtn.textContent = 'ADD +';

                const mobQty = document.createElement('div');
                mobQty.className = 'mob-qty-ctrl';
                mobQty.id = `mob-qty-${baseId}`;
                mobQty.innerHTML = `
                    <button class="mq-minus sq-btn">−</button>
                    <span class="mq-val">${totalInCart > 0 ? totalInCart : 1}</span>
                    <button class="mq-plus sq-btn">+</button>
                `;

                if (totalInCart > 0) {
                    mobAddBtn.style.display = 'none';
                    mobQty.style.display = 'flex';
                } else {
                    mobAddBtn.style.display = 'flex';
                    mobQty.style.display = 'none';
                }

                mobAddBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    window.openGroupVariantSheet(gKey);
                });
                mobQty.addEventListener('click', (e) => {
                    e.stopPropagation();
                    window.openGroupVariantSheet(gKey);
                });

                imgContainer.appendChild(mobAddBtn);
                imgContainer.appendChild(mobQty);

            } else if (card._mobStdItemId) {
                // Standard item: ADD+ → qty ctrl inline
                const id = card._mobStdItemId;
                const name = card._mobStdItemName;
                const price = card._mobStdItemPrice;
                const img = card._mobStdItemImg;
                const existingQty = getCartQty(id);

                const mobAdd = document.createElement('button');
                mobAdd.className = 'mob-add-btn';
                mobAdd.id = `mob-add-${id}`;
                mobAdd.textContent = 'ADD +';

                const mobQty = document.createElement('div');
                mobQty.className = 'mob-qty-ctrl';
                mobQty.id = `mob-qty-${id}`;
                mobQty.innerHTML = `
                    <button class="mq-minus sq-btn" onclick="event.stopPropagation(); mobUpdateQty('${id}','${name.replace(/'/g, "\\'")}',${price},'${img}',-1)">−</button>
                    <span class="mq-val" id="mob-qval-${id}">${existingQty > 0 ? existingQty : 1}</span>
                    <button class="mq-plus sq-btn" onclick="event.stopPropagation(); mobUpdateQty('${id}','${name.replace(/'/g, "\\'")}',${price},'${img}',1)">+</button>
                `;

                if (existingQty > 0) {
                    mobAdd.style.display = 'none';
                    mobQty.style.display = 'flex';
                } else {
                    mobAdd.style.display = 'flex';
                    mobQty.style.display = 'none';
                }

                mobAdd.addEventListener('click', (e) => {
                    e.stopPropagation();
                    addToCart(id, name, price, img);
                });

                imgContainer.appendChild(mobAdd);
                imgContainer.appendChild(mobQty);
            }
        }

        return card;
    }

    function renderOutletMenuPage(data) {
        const outletGrid = document.getElementById('outlet-menu-grid');
        if (!outletGrid) return;

        // Strict Filter for 100% Pure Veg items available at Physical Outlet (Exclude cloud_only items)
        const outletItems = data.filter(item => {
            const isVeg = item.dietaryPreference !== 'non-veg' && item.veg !== 'nonveg';
            const combinedText = ((item.name || '') + ' ' + (item.category || '')).toLowerCase();
            const isNonVeg = /chicken|egg|fish|mutton|murgh|seekh|kebab|kabab|keema/.test(combinedText);

            const avail = (item.availability || item.locationAvailability || 'both').toLowerCase();
            const isOutletAllowed = avail === 'both' || avail.includes('outlet');

            return isVeg && !isNonVeg && isOutletAllowed;
        });

        if (!outletItems || outletItems.length === 0) {
            outletGrid.innerHTML = '<div style="color:#aaa; text-align:center; grid-column:1/-1;">Loading Physical Outlet items...</div>';
            return;
        }

        // Group items by category
        const categoriesMap = {};

        outletItems.forEach(item => {
            const cat = item.category || 'Specialties';
            if (!categoriesMap[cat]) {
                categoriesMap[cat] = [];
            }

            // Deduplicate variants into base items
            const baseName = getNormalizedName(item.name);
            if (!categoriesMap[cat].some(i => getNormalizedName(i.name) === baseName)) {
                categoriesMap[cat].push(item);
            }
        });

        // Order categories using CATEGORY_ORDER plus any extras
        const presentCategories = Object.keys(categoriesMap);
        const orderedCategories = CATEGORY_ORDER.filter(c => presentCategories.includes(c));
        presentCategories.forEach(c => {
            if (!orderedCategories.includes(c)) orderedCategories.push(c);
        });

        let html = '';

        orderedCategories.forEach(catName => {
            const items = categoriesMap[catName];
            if (!items || items.length === 0) return;

            const iconMap = {
                "Star Special": "⭐",
                "Momos": "🥟",
                "Pizza": "🍕",
                "Sandwiches": "🥪",
                "Maggi": "🍜",
                "Pasta": "🍝",
                "Soup": "🍲",
                "Starters": "🍢",
                "Noodles/Rice": "🍚",
                "Main Course": "🍲",
                "Breads": "🫓",
                "Thali": "🍛",
                "Parathas": "🫓",
                "Daily Meal Specials": "🍱",
                "Drinks": "🥤",
                "Extras": "🍟"
            };

            const catIcon = iconMap[catName] || "🥗";

            html += `
                <div style="grid-column: 1 / -1; margin-top: 35px; margin-bottom: 15px; border-bottom: 2px solid rgba(244, 180, 0, 0.35); padding-bottom: 10px;">
                    <h3 style="font-family: var(--font-heading); font-size: 1.6rem; color: #ffffff; display: flex; align-items: center; gap: 10px;">
                        <span style="font-size: 1.8rem;">${catIcon}</span> ${catName}
                        <span style="font-size: 0.85rem; color: var(--amber-gold); font-weight: normal; margin-left: auto;">(${items.length} items)</span>
                    </h3>
                </div>
            `;

            items.forEach(item => {
                const itemImg = getItemImage(item.name);
                const price = item.price || item.full || item.half || 50;
                const displayPrice = Array.isArray(item.variants) && item.variants.length
                    ? item.variants.map(option => `${option.label} ₹${option.price}`).join(' · ')
                    : `₹${price}`;
                const displayName = item.name.replace(/\((Half|Full|half|full)\)/g, "").trim();
                const desc = (item.description && item.description !== 'nan' && item.description !== 'undefined') ? item.description : 'Freshly prepared at Barbil Physical Outlet.';

                html += `
                    <div class="menu-card" style="background: rgba(26, 22, 18, 0.75); border: 1px solid rgba(255,255,255,0.12); border-radius: 20px; padding: 20px; display: flex; flex-direction: column; justify-content: space-between;">
                        <div>
                            <div class="menu-img-container image-wrapper" style="height: 180px; margin: -20px -20px 16px -20px; border-radius: 20px 20px 0 0;">
                                <img src="${itemImg}" class="menu-img" loading="lazy" onerror="this.src='images/logo.png'">
                            </div>
                            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                                <span class="fssai-icon veg-icon" title="100% Pure Veg"><span class="fssai-dot"></span></span>
                                <span style="font-size: 0.72rem; font-weight: 800; color: #4ade80;">100% PURE VEG</span>
                            </div>
                            <h3 style="font-size: 1.15rem; color: #ffffff; margin-bottom: 6px; font-weight: 700;">${displayName}</h3>
                            <p style="font-size: 0.85rem; color: #94a3b8; margin-bottom: 14px; min-height: 20px;">${desc}</p>
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 14px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.08);">
                            <div style="color: var(--amber-gold); font-weight: 800; font-size: 1.05rem;">${displayPrice}</div>
                            <a href="tel:+916370680744" class="btn btn-outline" style="padding: 6px 14px; font-size: 0.8rem; border-radius: 20px; border-color: rgba(244,180,0,0.4); color: var(--amber-gold);">
                                <i class="fas fa-phone-alt" style="margin-right: 4px;"></i> Call Outlet
                            </a>
                        </div>
                    </div>
                `;
            });
        });

        outletGrid.innerHTML = html;
    }

    // Universal Grouping Engine for Half/Full & Custom Variant Pairs (Sweet / Salted)
    function buildMenuGrouping(items) {
        const baseGroups = {};
        (items || []).forEach(item => {
            const rawName = item.name || '';
            const lowerName = rawName.toLowerCase();
            const category = item.category || 'Other';
            const itemId = String(item._id || item.id || getNormalizedName(rawName));

            if (Array.isArray(item.variants) && item.variants.length > 0) {
                const baseName = getNormalizedName(rawName);
                const groupKey = `${category}_${baseName}`;
                baseGroups[groupKey] = {
                    groupKey: groupKey,
                    name: baseName,
                    displayName: rawName,
                    category,
                    subcategory: item.subcategory || '',
                    description: item.description,
                    image: getItemImage(rawName),
                    createdAt: item.createdAt || null,
                    numericId: Number(item.numericId || item.id || item._id) || 0,
                    variants: {
                        standard: { ...item, id: itemId }
                    },
                    customVariants: item.variants.map((variant, index) => ({
                        id: `${itemId}-variant-${index}`,
                        name: `${rawName} (${variant.label})`,
                        label: String(variant.label || ''),
                        price: Number(variant.price) || 0,
                        inStock: item.inStock !== false && variant.isAvailable !== false,
                        description: String(variant.description || item.description || ''),
                        image: String(variant.image || '')
                    }))
                };
                return;
            }

            // Check if item has dual options in brackets separated by / like "(Sweet / Salted)"
            const slashMatch = rawName.match(/\(([^/)]+)\s*\/\s*([^/)]+)\)/);
            if (slashMatch) {
                const opt1 = slashMatch[1].trim(); // e.g. "Sweet"
                const opt2 = slashMatch[2].trim(); // e.g. "Salted"
                const baseName = getNormalizedName(rawName);
                const displayName = rawName.replace(/\(.*?\)/g, "").trim();
                const groupKey = `${category}_${baseName}`;

                const itemId = String(item._id || item.id || baseName);

                baseGroups[groupKey] = {
                    groupKey: groupKey,
                    name: baseName,
                    displayName: displayName,
                    category: category,
                    subcategory: item.subcategory || '',
                    description: item.description,
                    image: getItemImage(item.name),
                    createdAt: item.createdAt || null,
                    numericId: Number(item.numericId || item.id || item._id) || 0,
                    variants: {
                        opt1: {
                            id: `${itemId}-opt1`,
                            name: `${displayName} (${opt1})`,
                            label: opt1,
                            price: item.price || item.full || 40,
                            inStock: item.inStock,
                            description: item.description
                        },
                        opt2: {
                            id: `${itemId}-opt2`,
                            name: `${displayName} (${opt2})`,
                            label: opt2,
                            price: item.price || item.full || 40,
                            inStock: item.inStock,
                            description: item.description
                        }
                    }
                };
                return;
            }

            const baseName = getNormalizedName(rawName);
            const groupKey = `${category}_${baseName}`;

            if (!baseGroups[groupKey]) {
                let displayName = rawName.replace(/\((Half|Full|half|full)\)/g, "").trim();
                baseGroups[groupKey] = {
                    groupKey: groupKey,
                    name: baseName,
                    displayName: displayName,
                    category: category,
                    subcategory: item.subcategory || '',
                    description: item.description,
                    image: getItemImage(item.name),
                    createdAt: item.createdAt || null,
                    numericId: Number(item.numericId || item.id || item._id) || 0,
                    variants: {}
                };
            } else {
                const prevT = baseGroups[groupKey].createdAt ? Date.parse(baseGroups[groupKey].createdAt) : 0;
                const currT = item.createdAt ? Date.parse(item.createdAt) : 0;
                if (Number.isFinite(currT) && (!Number.isFinite(prevT) || currT > prevT)) {
                    baseGroups[groupKey].createdAt = item.createdAt;
                }
                const currN = Number(item.numericId || item.id || item._id) || 0;
                if (currN > (Number(baseGroups[groupKey].numericId) || 0)) {
                    baseGroups[groupKey].numericId = currN;
                }
            }

            if (item.description && item.description !== 'nan' && item.description !== 'undefined' && item.description.trim() !== '') {
                baseGroups[groupKey].description = item.description;
            }
            if (item.subcategory) baseGroups[groupKey].subcategory = item.subcategory;

            if (lowerName.includes('(half)')) {
                baseGroups[groupKey].variants.half = item;
                if (item.description && item.description !== 'nan' && item.description !== 'undefined' && item.description.trim() !== '') {
                    baseGroups[groupKey].halfDesc = item.description;
                }
            } else if (lowerName.includes('(full)')) {
                baseGroups[groupKey].variants.full = item;
                if (item.description && item.description !== 'nan' && item.description !== 'undefined' && item.description.trim() !== '') {
                    baseGroups[groupKey].fullDesc = item.description;
                }
            } else {
                baseGroups[groupKey].variants.standard = item;

                // Check if this standard item has choices/options or is a Thali
                const isThali = (rawName && /thali/i.test(rawName)) || (category && /thali/i.test(category));
                const hasOptions = Array.isArray(item.options) && item.options.length > 0;
                if (hasOptions || isThali) {
                    const defaultThaliOptions = [
                        { label: 'Rice + Dal', desc: 'Steamed Basmati Rice with Homestyle Tadka Dal' },
                        { label: '5 Roti (5 Pcs)', desc: '5 Fresh Hot Whole Wheat Tawa Rotis' },
                        { label: 'Mix (Rice + Dal + 2 Rotis)', desc: 'Mini Rice, Homestyle Dal & 2 Hot Rotis' }
                    ];
                    const rawOpts = hasOptions ? item.options : defaultThaliOptions;
                    baseGroups[groupKey].customVariants = rawOpts.map((opt, index) => {
                        const optLabel = typeof opt === 'string' ? opt : (opt.label || opt.name || 'Option ' + (index + 1));
                        const optDesc = typeof opt === 'object' ? (opt.desc || opt.description || '') : '';
                        const optPrice = Number(typeof opt === 'object' && opt.price !== undefined ? opt.price : item.price) || Number(item.price) || 0;
                        return {
                            id: `${itemId}-opt-${index}`,
                            name: `${rawName} (${optLabel})`,
                            label: optLabel,
                            price: optPrice,
                            inStock: item.inStock !== false,
                            description: optDesc || item.description || '',
                            image: item.image || ''
                        };
                    });
                }
            }
        });

        // Ensure every group has groupKey and save to window.allGroupedMenu
        Object.keys(baseGroups).forEach(k => {
            baseGroups[k].groupKey = k;
        });
        window.allGroupedMenu = baseGroups;
        return baseGroups;
    }

    function renderBestSellers(itemsOrGroups) {
        const grid = document.getElementById('best-seller-items');
        if (!grid || !itemsOrGroups) return;
        grid.innerHTML = '';

        // If already grouped objects
        const groupsToRender = (Array.isArray(itemsOrGroups) && itemsOrGroups.length > 0 && itemsOrGroups[0].displayName)
            ? itemsOrGroups
            : Object.values(buildMenuGrouping(itemsOrGroups)).slice(0, 6);

        groupsToRender.forEach(group => {
            grid.appendChild(createMenuCard(group));
        });

        if (typeof syncMenuWithCart === 'function') syncMenuWithCart();
    }

    function renderNewArrivals(itemsOrGroups) {
        const newArrivalsSection = document.getElementById('new-arrivals');
        const newArrivalsContainer = document.getElementById('new-arrival-items');
        if (!newArrivalsContainer) return;

        newArrivalsContainer.innerHTML = '';
        const inputArr = Array.isArray(itemsOrGroups) ? itemsOrGroups : [];
        const groups = inputArr.length > 0 && inputArr[0].variants
            ? inputArr
            : Object.values(buildMenuGrouping(inputArr));

        if (groups.length === 0) {
            if (newArrivalsSection) newArrivalsSection.style.display = 'none';
            return;
        }
        if (newArrivalsSection) newArrivalsSection.style.display = '';

        groups.slice(0, 6).forEach(group => {
            newArrivalsContainer.appendChild(createMenuCard(group));
        });

        if (typeof syncMenuWithCart === 'function') syncMenuWithCart();
    }

    function renderMenu(items) {
        if (!menuGrid) return;
        menuGrid.innerHTML = '';

        let displayItems = (Array.isArray(items) ? items : []).filter(item => {
            const catLower = (item.category || '').toLowerCase();
            return item.isCraziestDeal !== true && !catLower.includes('craziest deal');
        });

        // Location filter — reads currentLocationFilter set by location-picker.js
        const loc = (typeof currentLocationFilter !== 'undefined') ? currentLocationFilter : 'all';
        if (loc === 'cloud') {
            displayItems = displayItems.filter(item =>
                !item.availability || item.availability === 'cloud_only' || item.availability === 'both'
            );
        } else if (loc === 'outlet') {
            displayItems = displayItems.filter(item =>
                item.availability === 'outlet_only' || item.availability === 'both'
            );
            // Outlet is pure veg — always force veg filter
            displayItems = displayItems.filter(item => {
                const combinedText = (item.name + ' ' + (item.description || '')).toLowerCase();
                const isEggless = combinedText.includes('eggless');
                const hasNonVegWords = /chicken|egg|fish|mutton|murgh|seekh|kebab|kabab|keema/.test(combinedText);
                const isNonVeg = item.veg === 'nonveg' || (!isEggless && hasNonVegWords);
                return !isNonVeg;
            });
        }

        // Dietary filter (only for cloud / all views)
        if (loc !== 'outlet' && currentDietaryFilter !== 'all') {
            displayItems = displayItems.filter(item => {
                const combinedText = (item.name + ' ' + (item.description || '')).toLowerCase();
                const isEggless = combinedText.includes('eggless');
                const hasNonVegWords = /chicken|egg|fish|mutton|murgh|seekh|kebab|kabab|keema/.test(combinedText);
                const isNonVeg = item.veg === 'nonveg' || (!isEggless && hasNonVegWords);
                return currentDietaryFilter === 'veg' ? !isNonVeg : isNonVeg;
            });
        }

        if (displayItems.length === 0) {
            if (!isMenuDataLoaded) {
                menuGrid.innerHTML = `
                    <div class="food-loader-wrapper">
                        <div class="food-icons-orbit">
                            <div class="food-center-glow">🔥</div>
                            <div class="food-icon-item item-1">🍛</div>
                            <div class="food-icon-item item-2">🍕</div>
                            <div class="food-icon-item item-3">🍔</div>
                            <div class="food-icon-item item-4">🧋</div>
                        </div>
                        <div class="loader-text-glow">Cooking Up Fresh Flavors...</div>
                        <div class="skeleton-cards-container">
                            <div class="skeleton-card"><div class="skeleton-img"></div><div class="skeleton-line title"></div><div class="skeleton-line price"></div><div class="skeleton-btn"></div></div>
                            <div class="skeleton-card"><div class="skeleton-img"></div><div class="skeleton-line title"></div><div class="skeleton-line price"></div><div class="skeleton-btn"></div></div>
                            <div class="skeleton-card"><div class="skeleton-img"></div><div class="skeleton-line title"></div><div class="skeleton-line price"></div><div class="skeleton-btn"></div></div>
                            <div class="skeleton-card"><div class="skeleton-img"></div><div class="skeleton-line title"></div><div class="skeleton-line price"></div><div class="skeleton-btn"></div></div>
                        </div>
                    </div>`;
            } else {
                menuGrid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-secondary);">No items found.</div>';
            }
            return;
        }

        // Process items into variant groups
        const baseGroups = buildMenuGrouping(displayItems);

        // Group the resulting cards by category for final display
        const groupedByCategory = {};
        Object.values(baseGroups).forEach(group => {
            if (!groupedByCategory[group.category]) groupedByCategory[group.category] = [];
            groupedByCategory[group.category].push(group);
        });

        const orderedCategories = [...new Set([...CATEGORY_ORDER, ...Object.keys(groupedByCategory)])];
        const categoryPopupEntries = [];

        // First section on Menu Page: "New Arrivals" (temporary priority override with auto-expiry, then latest by createdAt DESC, shown when not actively searching)
        const activeSearchText = document.getElementById('menu-search-input')?.value?.trim() || '';
        const newArrivalGroups = !activeSearchText ? getNewArrivalsGroups(Object.values(baseGroups), 6) : [];
        if (newArrivalGroups.length > 0) {
            const newArrSlug = 'cat-new-arrivals';
            categoryPopupEntries.push({ name: 'New Arrivals', slug: newArrSlug, count: newArrivalGroups.length, isVirtualSection: true });

            const newArrHeader = document.createElement('div');
            newArrHeader.id = newArrSlug;
            newArrHeader.className = 'category-header lw-cat-accordion lw-new-arrivals-header';
            newArrHeader.setAttribute('data-cat-name', 'New Arrivals');
            newArrHeader.innerHTML = `
                <h2>
                    <span>New Arrivals</span>
                    <span class="lw-new-arrivals-badge">✨ New</span>
                    <span class="lw-cat-count-pill">${newArrivalGroups.length}</span>
                </h2>
                <i class="fas fa-chevron-up lw-cat-chevron" aria-hidden="true"></i>
            `;
            newArrHeader.addEventListener('click', () => {
                const isCollapsed = newArrHeader.classList.toggle('collapsed');
                menuGrid.querySelectorAll(`[data-cat-section="${newArrSlug}"]`).forEach(node => {
                    node.classList.toggle('lw-cat-collapsed-item', isCollapsed);
                });
            });
            menuGrid.appendChild(newArrHeader);

            newArrivalGroups.forEach(group => {
                const card = createMenuCard(group);
                card.setAttribute('data-cat-section', newArrSlug);
                menuGrid.appendChild(card);
            });
        }

        orderedCategories.forEach(category => {
            if (!groupedByCategory[category] || groupedByCategory[category].length === 0) return;

            const catCount = groupedByCategory[category].length;
            const catSlug = 'cat-' + category.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
            const popupSubcategories = [];
            categoryPopupEntries.push({ name: category, slug: catSlug, count: catCount, subcategories: popupSubcategories });

            const catHeader = document.createElement('div');
            catHeader.id = catSlug;
            catHeader.className = 'category-header lw-cat-accordion';
            catHeader.setAttribute('data-cat-name', category);
            catHeader.innerHTML = `
                <h2>
                    <span>${category}</span>
                    <span class="lw-cat-count-pill">${catCount}</span>
                </h2>
                <i class="fas fa-chevron-up lw-cat-chevron" aria-hidden="true"></i>
            `;
            catHeader.addEventListener('click', () => {
                const isCollapsed = catHeader.classList.toggle('collapsed');
                menuGrid.querySelectorAll(`[data-cat-section="${catSlug}"]`).forEach(node => {
                    node.classList.toggle('lw-cat-collapsed-item', isCollapsed);
                });
            });
            menuGrid.appendChild(catHeader);

            const groupedBySubcategory = {};
            groupedByCategory[category].forEach(group => {
                const subcategory = group.subcategory || '';
                if (!groupedBySubcategory[subcategory]) groupedBySubcategory[subcategory] = [];
                groupedBySubcategory[subcategory].push(group);
            });

            const subcategoryOrder = (window.liveCategories || [])
                .filter(item => item.parentId && window.liveCategories.some(parent => parent._id === item.parentId && parent.name === category))
                .sort((a, b) => (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0))
                .map(item => item.name);
            const orderedSubcategories = [...new Set([...subcategoryOrder, ...Object.keys(groupedBySubcategory)])];

            orderedSubcategories.forEach(subcategory => {
                const groups = groupedBySubcategory[subcategory];
                if (!groups || !groups.length) return;
                if (subcategory) {
                    const subSlug = 'subcat-' + (category + '-' + subcategory).replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                    popupSubcategories.push({ name: subcategory, slug: subSlug, catSlug, count: groups.length });
                    const subHeader = document.createElement('div');
                    subHeader.id = subSlug;
                    subHeader.setAttribute('data-cat-section', catSlug);
                    subHeader.style.cssText = 'grid-column:1/-1; margin:10px 0 4px; color:var(--text-secondary); font-weight:700; font-size:1.05rem;';
                    subHeader.textContent = subcategory;
                    menuGrid.appendChild(subHeader);
                }
                groups.sort((a, b) => getGroupMinPrice(a) - getGroupMinPrice(b)).forEach(group => {
                    const card = createMenuCard(group);
                    card.setAttribute('data-cat-section', catSlug);
                    menuGrid.appendChild(card);
                });
            });
        });

        window.lwMenuCategoryEntries = categoryPopupEntries;
        renderZomatoCategoryPopup(categoryPopupEntries);

        if (isMenuExpanded) {
            initScrollSpy();
        }

        if (typeof syncMenuWithCart === 'function') syncMenuWithCart();

        // Support Google SearchAction (?q=...) and homepage quick category hash (#cat-...)
        if (!window._lwAppliedInitialQuery) {
            window._lwAppliedInitialQuery = true;
            try {
                const urlQ = new URLSearchParams(window.location.search).get('q');
                const searchInputEl = document.getElementById('menu-search-input');
                if (urlQ && searchInputEl && !searchInputEl.value) {
                    searchInputEl.value = urlQ.trim();
                    searchInputEl.dispatchEvent(new Event('input', { bubbles: true }));
                }
            } catch (e) { }
        }
        if (window.location.hash && !window._lwScrolledInitialHash && isMenuDataLoaded) {
            const targetId = window.location.hash.slice(1);
            const targetEl = document.getElementById(targetId);
            if (targetEl) {
                window._lwScrolledInitialHash = true;
                setTimeout(() => {
                    const y = targetEl.getBoundingClientRect().top + window.scrollY - 95;
                    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
                }, 120);
            }
        }
    }

    function openZomatoCategoryPopup() {
        const overlay = document.getElementById('lw-menu-cat-overlay');
        const popup = document.getElementById('lw-menu-cat-popup');
        if (overlay) overlay.classList.add('open');
        if (popup) popup.classList.add('open');
    }

    function closeZomatoCategoryPopup() {
        const overlay = document.getElementById('lw-menu-cat-overlay');
        const popup = document.getElementById('lw-menu-cat-popup');
        if (overlay) overlay.classList.remove('open');
        if (popup) popup.classList.remove('open');
    }

    function renderZomatoCategoryPopup(entries) {
        const listEl = document.getElementById('lw-menu-cat-list');
        const totalEl = document.getElementById('lw-menu-cat-total-count');
        if (!listEl) return;

        const list = Array.isArray(entries) ? entries : [];
        const realEntries = list.filter(entry => !entry.isVirtualSection);
        const totalSource = realEntries.length > 0 ? realEntries : list;
        const totalDishes = totalSource.reduce((sum, entry) => sum + (Number(entry.count) || 0), 0);
        if (totalEl) totalEl.textContent = `${totalDishes} dishes`;

        listEl.innerHTML = '';
        list.forEach((entry, idx) => {
            const subs = Array.isArray(entry.subcategories) ? entry.subcategories : [];
            const hasMultiSubs = subs.length > 1;

            const rowWrap = document.createElement('div');
            rowWrap.className = 'lw-menu-cat-group';

            const row = document.createElement('div');
            row.className = `lw-menu-cat-row${idx === 0 ? ' active' : ''}`;
            row.setAttribute('data-cat-target', entry.name);

            const nameBtn = document.createElement('button');
            nameBtn.type = 'button';
            nameBtn.className = 'lw-menu-cat-name-btn';
            nameBtn.textContent = entry.name;
            nameBtn.addEventListener('click', () => {
                closeZomatoCategoryPopup();
                if (typeof window.scrollToCategory === 'function') {
                    window.scrollToCategory(entry.name);
                }
            });

            const rightWrap = document.createElement('div');
            rightWrap.className = 'lw-menu-cat-right';

            let subContainer = null;
            if (hasMultiSubs) {
                const plusBtn = document.createElement('button');
                plusBtn.type = 'button';
                plusBtn.className = 'lw-menu-cat-plus-btn';
                plusBtn.setAttribute('aria-label', `Show subcategories for ${entry.name}`);
                plusBtn.textContent = '+';

                subContainer = document.createElement('div');
                subContainer.className = 'lw-menu-subcat-list';
                subs.forEach(sub => {
                    const subBtn = document.createElement('button');
                    subBtn.type = 'button';
                    subBtn.className = 'lw-menu-subcat-row';
                    subBtn.innerHTML = `
                        <span>${sub.name}</span>
                        <span class="lw-menu-cat-row-count">${sub.count}</span>
                    `;
                    subBtn.addEventListener('click', () => {
                        closeZomatoCategoryPopup();
                        if (typeof window.scrollToTargetId === 'function') {
                            window.scrollToTargetId(sub.slug, entry.slug, entry.name);
                        }
                    });
                    subContainer.appendChild(subBtn);
                });

                plusBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const isOpen = subContainer.classList.toggle('open');
                    plusBtn.textContent = isOpen ? '−' : '+';
                    plusBtn.classList.toggle('open', isOpen);
                });
                rightWrap.appendChild(plusBtn);
            }

            const countSpan = document.createElement('span');
            countSpan.className = 'lw-menu-cat-row-count';
            countSpan.textContent = entry.count;
            rightWrap.appendChild(countSpan);

            row.appendChild(nameBtn);
            row.appendChild(rightWrap);
            rowWrap.appendChild(row);
            if (subContainer) rowWrap.appendChild(subContainer);
            listEl.appendChild(rowWrap);
        });
    }

    function setupFilters(items) {
        if (!categoryFilters) return;

        categoryFilters.innerHTML = ''; // Clean single-row Zomato bar: Categories + All / Veg / Non-Veg

        const loc = (typeof currentLocationFilter !== 'undefined') ? currentLocationFilter : 'all';

        const openPopupBtn = document.createElement('button');
        openPopupBtn.type = 'button';
        openPopupBtn.id = 'lw-open-cat-popup-btn';
        openPopupBtn.className = 'lw-filter-chip';
        openPopupBtn.innerHTML = '<i class="fas fa-sliders-h"></i><span>Categories</span><i class="fas fa-caret-down"></i>';
        openPopupBtn.addEventListener('click', openZomatoCategoryPopup);
        categoryFilters.appendChild(openPopupBtn);

        const dietDefs = [
            { key: 'all', label: 'All', extraClass: '' },
            { key: 'veg', label: '<span class="lw-chip-dot veg"></span>Veg', extraClass: ' diet-veg' },
            { key: 'non-veg', label: '<span class="lw-chip-dot nonveg"></span>Non-Veg', extraClass: ' diet-nonveg' }
        ];
        dietDefs.forEach(d => {
            if (loc === 'outlet' && d.key === 'non-veg') return;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `lw-filter-chip diet-pill${d.extraClass}${currentDietaryFilter === d.key ? ' active' : ''}`;
            btn.setAttribute('data-diet', d.key);
            btn.innerHTML = d.label;
            btn.addEventListener('click', () => {
                categoryFilters.querySelectorAll('.diet-pill').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                currentDietaryFilter = d.key;
                if (isMenuExpanded) {
                    renderMenu(currentFilteredData);
                }
            });
            categoryFilters.appendChild(btn);
        });

        window.setActiveCategory = function (filterStr) {
            document.querySelectorAll('#lw-menu-cat-list .lw-menu-cat-row').forEach(row => {
                row.classList.toggle('active', row.getAttribute('data-cat-target') === filterStr);
            });
        };

        window.scrollToTargetId = function (targetId, catSlug, catName) {
            if (catName) window.setActiveCategory(catName);
            setTimeout(() => {
                if (catSlug) {
                    const catEl = document.getElementById(catSlug);
                    if (catEl && catEl.classList.contains('collapsed')) {
                        catEl.classList.remove('collapsed');
                        menuGrid?.querySelectorAll(`[data-cat-section="${catSlug}"]`).forEach(node => {
                            node.classList.remove('lw-cat-collapsed-item');
                        });
                    }
                }
                const el = document.getElementById(targetId);
                if (el) {
                    const navbar = document.querySelector('.navbar');
                    const stickyBar = document.getElementById('lw-search-sticky-bar');
                    const offset = (navbar ? navbar.offsetHeight : 64) + (stickyBar ? stickyBar.offsetHeight : 0) + 10;
                    const topPos = el.getBoundingClientRect().top + window.scrollY - offset;
                    window.scrollTo({ top: Math.max(0, topPos), behavior: 'smooth' });
                }
            }, 60);
        };

        window.scrollToCategory = function (filterStr) {
            if (!filterStr) return;
            window.setActiveCategory(filterStr);
            if (!isMenuExpanded) {
                const toggleBtn = document.getElementById('toggle-full-menu-btn');
                if (toggleBtn) toggleBtn.click();
            }
            const catSlug = 'cat-' + filterStr.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
            const targetId = filterStr === 'all' ? 'menu-section' : catSlug;
            window.scrollToTargetId(targetId, catSlug, filterStr);
        };
    }

    function initScrollSpy() {
        if (!window.IntersectionObserver) return;
        const sections = document.querySelectorAll('.category-header');
        if (!sections.length) return;

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const catName = entry.target.getAttribute('data-cat-name');
                    if (catName) {
                        window.setActiveCategory(catName);
                    }
                }
            });
        }, { rootMargin: '-140px 0px -55% 0px', threshold: 0 });

        sections.forEach(sec => observer.observe(sec));
    }

    // --- Cart System ---
    let cart = [];
    let availableCoupons = [];
    let appliedCoupon = null;
    let discountAmount = 0;

    // Load initial state from localStorage
    try {
        const savedCoupon = localStorage.getItem('littiWaleAppliedCoupon');
        if (savedCoupon) {
            appliedCoupon = JSON.parse(savedCoupon);
            discountAmount = Number(localStorage.getItem('littiWaleDiscountAmount')) || 0;
        }
    } catch (e) { console.error("Error loading coupon state", e); }

    let restaurantNote = '';

    // --- Delivery Logic ---
    let deliveryCharge = 0;
    let deliveryStatus = 'UNKNOWN'; // 'AVAILABLE', 'UNAVAILABLE', 'UNKNOWN'
    window.adminDeliveryRate = window.adminDeliveryRate || 30;
    let activeLocForDelivery = sessionStorage.getItem('littiWaleLocation') || 'cloud';
    let RESTAURANT_LAT = activeLocForDelivery === 'outlet' ? 22.099435 : 22.1152751;
    let RESTAURANT_LNG = activeLocForDelivery === 'outlet' ? 85.386035 : 85.3871145;

    document.addEventListener('littiWaleLocationSelected', function (e) {
        let loc = e.detail;
        RESTAURANT_LAT = loc === 'outlet' ? 22.099435 : 22.1152751;
        RESTAURANT_LNG = loc === 'outlet' ? 85.386035 : 85.3871145;
        if (deliveryStatus === 'AVAILABLE' || deliveryStatus === 'CALCULATING') {
            getUserLocation();
        }
    });

    // --- Static Coupon Logic ---
    function getMergedCoupons(staticCoupons) {
        return [...staticCoupons];
    }

    function calculateDistance(lat1, lon1, lat2, lon2) {
        const R = 6371; // Earth's radius in km
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c; // Distance in km
    }

    function getUserLocation() {
        if ("geolocation" in navigator) {
            deliveryStatus = 'CALCULATING';
            updateCartUI();
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const userLat = position.coords.latitude;
                    const userLng = position.coords.longitude;
                    const distanceKm = calculateDistance(userLat, userLng, RESTAURANT_LAT, RESTAURANT_LNG);
                    const roundedKm = Math.max(1, Math.round(distanceKm));
                    const currentRate = Number(window.adminDeliveryRate || 30);
                    if (roundedKm > 15) {
                        deliveryStatus = 'UNAVAILABLE';
                        deliveryCharge = 0;
                    } else {
                        deliveryCharge = roundedKm * currentRate;
                        deliveryStatus = 'AVAILABLE';
                    }
                    updateCartUI();
                },
                (error) => {
                    console.warn("Location access denied or failed. Delivery will be calculated by kitchen.");
                    deliveryStatus = 'UNKNOWN';
                    deliveryCharge = 0;
                    updateCartUI();
                },
                { timeout: 10000 }
            );
        } else {
            console.warn("Geolocation not supported. Delivery will be calculated by kitchen.");
            deliveryStatus = 'UNKNOWN';
            deliveryCharge = 0;
            updateCartUI();
        }
    }

    // --- Toast Notification ---
    // ---- Robust Toast Utility (Mobile Optimized) ----
    const TOAST_ID = "add-to-cart";
    const toast = {
        timeoutId: null,
        activeId: null, // Track specific IDs for flow control
        isMobile: window.innerWidth <= 768,

        log(action, status, message = "") {
            const timestamp = new Date().toISOString();
            const logEntry = `[Toast] ${timestamp} | Action: ${action} | Status: ${status} ${message ? "| Msg: " + message : ""}`;

            if (status === "failed") {
                console.error(logEntry);
            } else {
                console.log(logEntry);
            }
        },

        isActive(id) {
            return this.activeId === id;
        },

        dismiss(id = null) {
            try {
                if (id && this.activeId !== id) return;
                if (this.timeoutId) {
                    clearTimeout(this.timeoutId);
                    this.timeoutId = null;
                }
                const toastEl = document.getElementById('cart-toast');
                if (toastEl) {
                    toastEl.classList.remove('show');
                    toastEl.classList.add('hide-toast');
                    setTimeout(() => {
                        toastEl.classList.remove('hide-toast');
                    }, 350);
                }
                this.activeId = null;
                this.log("dismiss", "success", id ? `ID: ${id}` : "");
            } catch (error) {
                this.log("dismiss", "failed", error.message);
            }
        },

        success(message, config = {}) {
            try {
                // Don't show floating toast if cart drawer is already open
                const cartDrawer = document.getElementById('cart-drawer');
                if (cartDrawer && cartDrawer.classList.contains('open')) {
                    return;
                }

                const toastId = config.toastId || null;
                const duration = this.isMobile ? 1200 : 1500;

                this.dismiss();

                const toastEl = document.getElementById('cart-toast');
                if (!toastEl) return;

                this.activeId = toastId;
                toastEl.innerHTML = `<i class="fas fa-check-circle"></i> <span>${message}</span>`;
                toastEl.classList.remove('hide-toast');
                toastEl.classList.add('show');

                // Force visual hide after duration
                this.timeoutId = setTimeout(() => {
                    this.dismiss();
                }, duration);

            } catch (error) {
                this.log("show", "failed", error.message);
            }
        }
    };


    // Backward compatibility wrapper
    function showToast(message) {
        toast.success(message);
    }

    // ============================================================
    // MOBILE MENU CARD HELPERS
    // ============================================================

    /** Get current cart quantity for a given item id or option */
    function getCartQty(id) {
        if (!id) return 0;
        const exact = cart.find(c => c.id === id);
        if (exact) return exact.quantity;
        const prefixItems = cart.filter(c => c.id.startsWith(id + '_') || c.id.startsWith(id + '-'));
        if (prefixItems.length === 1) return prefixItems[0].quantity;
        if (prefixItems.length > 1) {
            return prefixItems.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
        }
        return 0;
    }

    /** Update mobile overlay qty control and sync cart */
    window.mobUpdateQty = function (id, name, price, img, delta) {
        if (delta > 0 && window.isRestaurantCurrentlyOpen === false) {
            if (typeof window.showRestaurantClosedModal === 'function') {
                window.showRestaurantClosedModal();
            } else {
                document.getElementById('restaurant-closed-overlay')?.classList.add('show');
            }
            return false;
        }
        const current = getCartQty(id);
        const newQty = current + delta;

        if (newQty <= 0) {
            // Remove from cart and swap back to ADD+
            updateQuantity(id, -current); // set to 0
            const mobAdd = document.getElementById(`mob-add-${id}`);
            const mobQty = document.getElementById(`mob-qty-${id}`);
            if (mobAdd) mobAdd.style.display = 'flex';
            if (mobQty) mobQty.style.display = 'none';
            return;
        }

        updateQuantity(id, delta);
        const valEl = document.getElementById(`mob-qval-${id}`);
        if (valEl) valEl.textContent = newQty;
    };

    /** Close universal variant / portion bottom sheet */
    function closeHFSheet() {
        const sheet = document.getElementById('hf-variant-sheet');
        const overlay = document.getElementById('hf-sheet-overlay');
        if (sheet) sheet.classList.remove('open');
        if (overlay) overlay.classList.remove('open');
    }
    window.closeHFSheet = closeHFSheet;

    /** Render options inside the universal bottom sheet */
    function renderSheetOptions() {
        const sheet = document.getElementById('hf-variant-sheet');
        if (!sheet || !Array.isArray(sheet._currentVariants)) return;
        const container = document.getElementById('hf-sheet-options-container');
        if (!container) return;

        container.innerHTML = '';

        sheet._currentVariants.forEach(variant => {
            const vId = variant.id;
            const vLabel = variant.label || variant.name || 'Option';
            const vPrice = Number(variant.price) || 0;
            const vDesc = variant.description || variant.desc || '';
            const inStock = variant.inStock !== false && variant.isAvailable !== false;
            const qty = getCartQty(vId);

            const row = document.createElement('div');
            row.className = `hf-sheet-opt-row${inStock ? '' : ' out-of-stock'}`;
            row.id = `hf-row-${vId}`;

            let actionHtml = '';
            if (!inStock) {
                actionHtml = `<span class="hf-opt-oos">Out of stock</span>`;
            } else if (qty > 0) {
                actionHtml = `
                    <div class="hf-opt-qty-pill">
                        <button class="sq-btn sq-minus" data-id="${vId}" aria-label="Decrease quantity">−</button>
                        <span class="sq-val" id="hf-val-${vId}">${qty}</span>
                        <button class="sq-btn sq-plus" data-id="${vId}" aria-label="Increase quantity">+</button>
                    </div>
                `;
            } else {
                actionHtml = `
                    <button class="add-to-cart-btn sq-add-btn" data-id="${vId}" style="padding: 7px 16px; font-size: 0.85rem; border-radius: 9px; width: auto; min-width: 80px; background:#16a34a; color:#fff; border:none; font-weight:700; cursor:pointer;">
                        ADD +
                    </button>
                `;
            }

            row.innerHTML = `
                <div class="hf-opt-info">
                    <div class="hf-opt-label">${vLabel}</div>
                    ${vDesc ? `<div class="hf-opt-desc">${vDesc}</div>` : ''}
                    <div class="hf-opt-price">₹${vPrice}</div>
                </div>
                <div class="hf-opt-action" id="hf-action-${vId}">
                    ${actionHtml}
                </div>
            `;

            // Wire events
            const addBtn = row.querySelector('.sq-add-btn');
            if (addBtn) {
                addBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    window.addToCart(vId, variant.name || `${sheet._currentTitle} (${vLabel})`, vPrice, sheet._currentImg, vLabel);
                    renderSheetOptions();
                });
            }
            const plusBtn = row.querySelector('.sq-plus');
            if (plusBtn) {
                plusBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    window.addToCart(vId, variant.name || `${sheet._currentTitle} (${vLabel})`, vPrice, sheet._currentImg, vLabel);
                    renderSheetOptions();
                });
            }
            const minusBtn = row.querySelector('.sq-minus');
            if (minusBtn) {
                minusBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    updateQuantity(vId, -1);
                    renderSheetOptions();
                });
            }

            container.appendChild(row);
        });
    }

    /** Open Universal Variant & Option Sheet / Modal */
    function openUniversalVariantSheet(title, variantsList, img, subtitle, groupKey) {
        let overlay = document.getElementById('hf-sheet-overlay');
        let sheet = document.getElementById('hf-variant-sheet');
        if (!sheet) {
            document.body.insertAdjacentHTML('beforeend', `
                <div id="hf-sheet-overlay"></div>
                <div id="hf-variant-sheet">
                    <div class="hf-sheet-header">
                        <div class="hf-sheet-handle"></div>
                        <button class="hf-sheet-close-btn" id="hf-sheet-close" aria-label="Close">×</button>
                        <div class="hf-sheet-title" id="hf-sheet-name"></div>
                        <div class="hf-sheet-subtitle" id="hf-sheet-subtitle"></div>
                    </div>
                    <div class="hf-sheet-options" id="hf-sheet-options-container"></div>
                </div>
            `);
            overlay = document.getElementById('hf-sheet-overlay');
            sheet = document.getElementById('hf-variant-sheet');
            overlay.addEventListener('click', closeHFSheet);
            document.getElementById('hf-sheet-close').addEventListener('click', closeHFSheet);
        }

        const titleEl = document.getElementById('hf-sheet-name');
        const subEl = document.getElementById('hf-sheet-subtitle');

        if (titleEl) titleEl.textContent = title || 'Select Option';
        if (subEl) subEl.textContent = subtitle || 'Customise your portion or choice';

        sheet._currentGroupKey = groupKey;
        sheet._currentVariants = variantsList;
        sheet._currentImg = img || 'images/logo.png';
        sheet._currentTitle = title;

        renderSheetOptions();

        overlay.classList.add('open');
        sheet.classList.add('open');
    }
    window.openUniversalVariantSheet = openUniversalVariantSheet;

    /** Universal group variant opener called from menu cards and add-to-cart */
    window.openGroupVariantSheet = function (groupKey) {
        if (window.isRestaurantCurrentlyOpen === false) {
            if (typeof window.showRestaurantClosedModal === 'function') {
                window.showRestaurantClosedModal();
            } else {
                document.getElementById('restaurant-closed-overlay')?.classList.add('show');
            }
            return false;
        }
        let group = null;
        if (window.allGroupedMenu) {
            if (window.allGroupedMenu[groupKey]) {
                group = window.allGroupedMenu[groupKey];
            } else {
                group = Object.values(window.allGroupedMenu).find(g =>
                    g.groupKey === groupKey ||
                    g.name === groupKey ||
                    (g.displayName && g.displayName.toLowerCase() === String(groupKey).toLowerCase()) ||
                    (g.variants && Object.values(g.variants).some(v => v && (v.id === groupKey || String(v.id).replace(/-half|_half|-full|_full|-opt\d+/g, '') === String(groupKey))))
                );
            }
        }

        // Fallback: search in menuData if not found in groupedMenu
        if (!group && typeof menuData !== 'undefined' && Array.isArray(menuData)) {
            const rawItem = menuData.find(i => String(i.id) === String(groupKey) || String(i._id) === String(groupKey) || i.name === groupKey);
            if (rawItem) {
                const rawName = rawItem.name || 'Item';
                const itemId = String(rawItem._id || rawItem.id);
                const isThali = (rawName && /thali/i.test(rawName)) || (rawItem.category && /thali/i.test(rawItem.category));
                let variantsList = [];

                if (Array.isArray(rawItem.variants) && rawItem.variants.length > 0) {
                    variantsList = rawItem.variants.map((v, idx) => ({
                        id: `${itemId}-variant-${idx}`,
                        name: `${rawName} (${v.label})`,
                        label: v.label,
                        price: Number(v.price) || 0,
                        inStock: rawItem.inStock !== false && v.isAvailable !== false,
                        description: v.description || rawItem.description || ''
                    }));
                } else if (Array.isArray(rawItem.options) && rawItem.options.length > 0) {
                    variantsList = rawItem.options.map((opt, idx) => {
                        const optLabel = typeof opt === 'string' ? opt : (opt.label || opt.name || 'Option ' + (idx + 1));
                        const optDesc = typeof opt === 'object' ? (opt.desc || opt.description || '') : '';
                        const optPrice = Number(typeof opt === 'object' && opt.price !== undefined ? opt.price : rawItem.price) || Number(rawItem.price) || 0;
                        return {
                            id: `${itemId}-opt-${idx}`,
                            name: `${rawName} (${optLabel})`,
                            label: optLabel,
                            price: optPrice,
                            inStock: rawItem.inStock !== false,
                            description: optDesc || rawItem.description || ''
                        };
                    });
                } else if (isThali) {
                    const defaultThaliOptions = [
                        { label: 'Rice + Dal', desc: 'Steamed Basmati Rice with Homestyle Tadka Dal' },
                        { label: '5 Roti (5 Pcs)', desc: '5 Fresh Hot Whole Wheat Tawa Rotis' },
                        { label: 'Mix (Rice + Dal + 2 Rotis)', desc: 'Mini Rice, Homestyle Dal & 2 Hot Rotis' }
                    ];
                    variantsList = defaultThaliOptions.map((opt, idx) => ({
                        id: `${itemId}-opt-${idx}`,
                        name: `${rawName} (${opt.label})`,
                        label: opt.label,
                        price: Number(rawItem.price) || 0,
                        inStock: rawItem.inStock !== false,
                        description: opt.desc || ''
                    }));
                }

                if (variantsList.length > 0) {
                    openUniversalVariantSheet(rawName, variantsList, rawItem.image, 'Choose your portion / combination', itemId);
                    return;
                }
            }
        }

        if (!group) {
            console.warn('Group not found for variant sheet:', groupKey);
            return;
        }

        const title = group.displayName || group.name || 'Select Option';
        const img = group.image || 'images/logo.png';
        let variantsList = [];
        let subtitle = 'Choose your portion or choice';

        if (Array.isArray(group.customVariants) && group.customVariants.length > 0) {
            variantsList = group.customVariants;
            subtitle = (title.toLowerCase().includes('thali')) ? 'Select your Thali Combination' : 'Choose your option / portion';
        } else if (group.variants) {
            const v1 = group.variants.half || group.variants.opt1;
            const v2 = group.variants.full || group.variants.opt2;
            if (v1 && v2) {
                const v1Label = group.variants.half ? 'Half' : (group.variants.opt1?.label || 'Option 1');
                const v2Label = group.variants.full ? 'Full' : (group.variants.opt2?.label || 'Option 2');
                subtitle = (v1Label === 'Half' && v2Label === 'Full') ? 'Choose your portion size' : 'Choose your flavor / option';
                variantsList = [
                    {
                        id: v1.id,
                        name: v1.name || `${title} (${v1Label})`,
                        label: v1Label,
                        price: v1.price,
                        inStock: v1.inStock !== false,
                        description: group.halfDesc || v1.description || ''
                    },
                    {
                        id: v2.id,
                        name: v2.name || `${title} (${v2Label})`,
                        label: v2Label,
                        price: v2.price,
                        inStock: v2.inStock !== false,
                        description: group.fullDesc || v2.description || ''
                    }
                ];
            }
        }

        if (variantsList.length > 0) {
            openUniversalVariantSheet(title, variantsList, img, subtitle, group.groupKey || groupKey);
        }
    };

    /** Backward compatibility alias for any existing caller */
    window.openHFVariantSheet = function (itemName, v1, v2, img, mobAddBtn, v1Label = 'Half', v2Label = 'Full') {
        if (v1 && v2) {
            const variantsList = [
                { id: v1.id, name: v1.name || `${itemName} (${v1Label})`, label: v1Label, price: v1.price, inStock: v1.inStock !== false },
                { id: v2.id, name: v2.name || `${itemName} (${v2Label})`, label: v2Label, price: v2.price, inStock: v2.inStock !== false }
            ];
            openUniversalVariantSheet(itemName, variantsList, img, 'Choose your portion size', itemName);
        } else {
            window.openGroupVariantSheet(itemName);
        }
    };

    let cartSyncListenersAttached = false;
    function syncCartFromStorage() {
        try {
            const rawCart = localStorage.getItem('littiWaleCart');
            const parsed = rawCart ? JSON.parse(rawCart) : [];
            cart = Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            cart = [];
        }
        try {
            const rawCoupon = localStorage.getItem('littiWaleAppliedCoupon');
            appliedCoupon = (rawCoupon && cart.length > 0) ? JSON.parse(rawCoupon) : null;
            discountAmount = appliedCoupon ? (Number(localStorage.getItem('littiWaleDiscountAmount')) || 0) : 0;
        } catch (e) {
            appliedCoupon = null;
            discountAmount = 0;
        }
        if (typeof updateCartUI === 'function') {
            updateCartUI();
        }
    }

    // Initialize Cart
    function initCart() {
        const storedCart = localStorage.getItem('littiWaleCart');
        if (storedCart) {
            cart = JSON.parse(storedCart);
        }

        if (!cartSyncListenersAttached) {
            cartSyncListenersAttached = true;
            window.addEventListener('pageshow', () => syncCartFromStorage());
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') syncCartFromStorage();
            });
            window.addEventListener('storage', (e) => {
                if (!e.key || e.key === 'littiWaleCart' || e.key === 'littiWaleAppliedCoupon' || e.key === 'littiWaleDiscountAmount') {
                    syncCartFromStorage();
                }
            });
        }

        // Fetch live coupons from Admin API to validate stored coupon state
        loadLiveCoupons().then(coupons => {
            if (appliedCoupon) {
                const stillValid = (coupons || []).find(c => c.code === appliedCoupon.code && c.active === true);
                if (!stillValid || cart.length === 0) {
                    appliedCoupon = null;
                    discountAmount = 0;
                    localStorage.removeItem('littiWaleAppliedCoupon');
                    localStorage.removeItem('littiWaleDiscountAmount');
                }
            }
            updateCartUI();
        }).catch(err => {
            console.error("Error validating coupons:", err);
            updateCartUI();
        });

        // Fetch location details exclusively for Delivery Calculation
        getUserLocation();
    }

    // Global add to cart function accessible from inline HTML onclick
    window.addToCart = function (id, name, price, image, selectedOption = null) {
        // Block adding to cart when restaurant is closed (manual or outside operating hours) and show closed modal + timer
        if (window.isRestaurantCurrentlyOpen === false) {
            if (typeof window.showRestaurantClosedModal === 'function') {
                window.showRestaurantClosedModal();
            } else {
                const closedOverlay = document.getElementById('restaurant-closed-overlay');
                if (closedOverlay) {
                    closedOverlay.classList.add('show');
                } else {
                    const reason = window.restaurantClosedReason || 'Outside Operating Hours';
                    if (typeof window.showAlert === 'function') {
                        window.showAlert(`We are currently closed (${reason}). Online ordering is paused. You can view our menu items!`, { title: 'Ordering Paused (View Only)', icon: '🔒', type: 'warning' });
                    } else {
                        alert(`We are currently closed (${reason}). Online ordering is paused.`);
                    }
                }
            }
            return false;
        }

        if (!selectedOption) {
            let groupToOpen = null;
            if (window.allGroupedMenu) {
                if (window.allGroupedMenu[id]) {
                    groupToOpen = window.allGroupedMenu[id];
                } else {
                    groupToOpen = Object.values(window.allGroupedMenu).find(g =>
                        g.groupKey === id ||
                        g.name === id ||
                        (g.displayName && g.displayName.toLowerCase() === String(name).toLowerCase()) ||
                        (g.variants && Object.values(g.variants).some(v => v && (v.id === id || String(v.id).replace(/-half|_half|-full|_full|-opt\d+/g, '') === String(id))))
                    );
                }
            }

            if (groupToOpen && (
                (Array.isArray(groupToOpen.customVariants) && groupToOpen.customVariants.length > 0) ||
                (groupToOpen.variants && groupToOpen.variants.half && groupToOpen.variants.full) ||
                (groupToOpen.variants && groupToOpen.variants.opt1 && groupToOpen.variants.opt2)
            )) {
                window.openGroupVariantSheet(groupToOpen.groupKey);
                return false;
            }

            const baseId = String(id).replace(/_half|-half|_full|-full|-opt\d+|-variant-\d+/g, '');
            const menuItem = (typeof menuData !== 'undefined' && Array.isArray(menuData)) ? menuData.find(i => String(i.id) === String(baseId) || String(i._id) === String(baseId) || i.name === name) : null;

            const isThali = (name && /thali/i.test(name)) ||
                (menuItem && menuItem.category && /thali/i.test(menuItem.category)) ||
                (menuItem && menuItem.name && /thali/i.test(menuItem.name));

            const hasPricedVariants = menuItem && Array.isArray(menuItem.variants) && menuItem.variants.length > 0;
            const hasOptions = menuItem && Array.isArray(menuItem.options) && menuItem.options.length > 0;

            if (hasPricedVariants || hasOptions || isThali) {
                window.openGroupVariantSheet(baseId || id);
                return false;
            }
        }

        let cartId = id;
        const optSlug = selectedOption ? String(selectedOption).trim().replace(/\s+/g, '-') : '';
        if (optSlug && !id.includes(optSlug) && !id.includes('-variant-') && !id.includes('-opt-') && !id.endsWith('_half') && !id.endsWith('_full')) {
            cartId = `${id}_${optSlug}`;
        }

        let cartName = name;
        if (selectedOption && !name.toLowerCase().includes(`(${String(selectedOption).toLowerCase().trim()})`)) {
            cartName = `${name} (${selectedOption})`;
        }

        const existingItem = cart.find(item => item.id === cartId);

        if (existingItem) {
            existingItem.quantity += 1;
        } else {
            cart.push({ id: cartId, name: cartName, price: Number(price) || 0, image, quantity: 1, selectedOption });
        }

        saveCart();
        updateCartUI();

        // If variant sheet is open, sync its row quantities
        if (document.getElementById('hf-variant-sheet')?.classList.contains('open')) {
            renderSheetOptions();
        }

        if (!toast.isActive(TOAST_ID)) {
            toast.success(`${cartName} added to cart!`, {
                toastId: TOAST_ID,
                autoClose: toast.isMobile ? 1200 : 1500,
                hideProgressBar: true,
                pauseOnHover: false,
                closeOnClick: true
            });
        }

        // On menu page with sticky bottom cart bar, let customer keep browsing & adding items
        const hasStickyCartBar = Boolean(document.getElementById('lw-sticky-cart-bar'));
        if (!hasStickyCartBar) {
            const cartDrawer = document.getElementById('cart-drawer');
            if (cartDrawer) {
                cartDrawer.classList.add('open');
            }
        }

        return true;
    };

    window.addDealToCart = function (id, name, price, originalPrice, noteText, image) {
        const existingItem = cart.find(item => item.id === id);
        if (existingItem) {
            existingItem.quantity += 1;
        } else {
            cart.push({
                id: id,
                name: name,
                price: price,
                originalPrice: originalPrice,
                isCombo: true,
                note: noteText,
                image: image,
                quantity: 1
            });
        }
        saveCart();
        updateCartUI();

        if (!toast.isActive(TOAST_ID)) {
            toast.success(`${name} added to cart!`, {
                toastId: TOAST_ID,
                autoClose: toast.isMobile ? 1200 : 1500,
                hideProgressBar: true,
                pauseOnHover: false,
                closeOnClick: true
            });
        }

        const hasStickyCartBar = Boolean(document.getElementById('lw-sticky-cart-bar'));
        if (!hasStickyCartBar) {
            const cartDrawer = document.getElementById('cart-drawer');
            if (cartDrawer) {
                cartDrawer.classList.add('open');
            }
        }
        return true;
    };

    window.updateQuantity = function (id, change) {
        if (change > 0 && window.isRestaurantCurrentlyOpen === false) {
            if (typeof window.showRestaurantClosedModal === 'function') {
                window.showRestaurantClosedModal();
            } else {
                document.getElementById('restaurant-closed-overlay')?.classList.add('show');
            }
            return false;
        }
        let itemIndex = cart.findIndex(item => item.id === id);
        if (itemIndex === -1) {
            itemIndex = cart.findIndex(item => item.id.startsWith(id + '_') || item.id.startsWith(id + '-'));
        }
        if (itemIndex > -1) {
            cart[itemIndex].quantity += change;

            if (cart[itemIndex].quantity <= 0) {
                cart.splice(itemIndex, 1);
            }

            saveCart();
            updateCartUI();

            // If variant sheet is open, sync its row quantities
            if (document.getElementById('hf-variant-sheet')?.classList.contains('open')) {
                renderSheetOptions();
            }
        }
    };

    window.removeFromCart = function (id) {
        cart = cart.filter(item => item.id !== id);
        saveCart();
        updateCartUI();
    };

    window.reorderItemsIntoCart = function (items) {
        if (!items || !Array.isArray(items) || items.length === 0) return 0;
        let count = 0;
        items.forEach(it => {
            const name = it.name || 'Dish Item';
            const price = Number(it.price) || 100;
            const qty = Number(it.quantity) || 1;
            const id = it.id || it._id || `reorder_${name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

            const existing = cart.find(c => c.name === name || c.id === id);
            if (existing) {
                existing.quantity += qty;
            } else {
                cart.push({
                    id: id,
                    name: name,
                    price: price,
                    quantity: qty,
                    image: it.image || 'images/logo.png',
                    diet: it.diet || 'veg'
                });
            }
            count += qty;
        });

        saveCart();
        updateCartUI();
        syncMenuWithCart();

        const cartDrawer = document.getElementById('cart-drawer');
        if (cartDrawer) {
            cartDrawer.classList.add('open');
            document.body.style.overflow = 'hidden';
        }

        return count;
    };

    function saveCart() {
        localStorage.setItem('littiWaleCart', JSON.stringify(cart));
    }

    function updateCartUI() {
        // Update badges
        const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
        const navBadge = document.getElementById('cart-count');
        const fabBadge = document.getElementById('fab-cart-badge');

        if (navBadge) navBadge.textContent = totalItems;
        if (fabBadge) fabBadge.textContent = totalItems;

        // Sync Zomato-style sticky bottom cart bar (on menu page)
        const stickyCartBar = document.getElementById('lw-sticky-cart-bar');
        const stickyCartCount = document.getElementById('lw-sticky-cart-count');
        const stickyCartTotal = document.getElementById('lw-sticky-cart-total');
        if (stickyCartBar) {
            const itemsSubtotal = cart.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0);
            const stickyOfferState = typeof window.getFestiveOfferState === 'function' ? window.getFestiveOfferState(itemsSubtotal) : null;
            const drawerOpen = document.getElementById('cart-drawer')?.classList.contains('open');
            if (totalItems > 0 && !drawerOpen) {
                if (stickyCartCount) stickyCartCount.textContent = `${totalItems} item${totalItems === 1 ? '' : 's'} added`;
                if (stickyCartTotal) stickyCartTotal.textContent = `₹${itemsSubtotal}`;
                let nudgeEl = document.getElementById('lw-sticky-cart-nudge');
                if (!nudgeEl) {
                    const infoBox = stickyCartBar.querySelector('.lw-sticky-cart-info');
                    if (infoBox) {
                        nudgeEl = document.createElement('div');
                        nudgeEl.id = 'lw-sticky-cart-nudge';
                        nudgeEl.className = 'lw-sticky-cart-nudge';
                        infoBox.parentElement.insertBefore(nudgeEl, infoBox.nextSibling);
                    }
                }
                if (nudgeEl) {
                    if (stickyOfferState && stickyOfferState.isActive) {
                        nudgeEl.style.display = 'block';
                        nudgeEl.textContent = stickyOfferState.unlockedTier
                            ? (stickyOfferState.nextTier
                                ? `🎁 FREE ${stickyOfferState.unlockedTier.giftName} unlocked! +₹${stickyOfferState.amountNeeded} for ${stickyOfferState.nextTier.giftName}`
                                : `🏆 FREE ${stickyOfferState.unlockedTier.giftName} unlocked!`)
                            : `🎁 +₹${stickyOfferState.amountNeeded} more for FREE ${stickyOfferState.nextTier.giftName}`;
                    } else {
                        nudgeEl.style.display = 'none';
                    }
                }
                stickyCartBar.style.display = 'flex';
                document.body.classList.add('has-sticky-cart');
            } else {
                stickyCartBar.style.display = 'none';
                document.body.classList.remove('has-sticky-cart');
            }
        }

        // Update Cart Section UI
        const container = document.getElementById('cart-items-container');
        const summary = document.getElementById('cart-summary');
        const subtotalEl = document.getElementById('cart-subtotal-amount');
        const deliveryEl = document.getElementById('cart-delivery-amount');
        const totalEl = document.getElementById('cart-total-amount');
        const footerCta = document.getElementById('cart-footer-cta');
        const checkoutBtnTotal = document.getElementById('checkout-btn-total');
        const stickyCheckoutBtn = document.getElementById('checkout-btn');

        if (!container || !totalEl) {
            if (footerCta) {
                footerCta.style.display = cart.length > 0 ? 'flex' : 'none';
            }
            if (checkoutBtnTotal) {
                const currentTotal = cart.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0);
                checkoutBtnTotal.textContent = `₹${currentTotal}`;
            }
            if (stickyCheckoutBtn && cart.length === 0) {
                stickyCheckoutBtn.disabled = true;
                stickyCheckoutBtn.style.opacity = '0.6';
            }
            return;
        }

        if (cart.length === 0) {
            container.innerHTML = '<div class="empty-cart-msg" style="text-align:center; padding:40px 20px; color:#9ca3af; font-size:1.05rem;">Your cart is empty</div>';
            if (summary) summary.style.display = 'none';
            const couponSection = document.getElementById('coupon-section');
            if (couponSection) couponSection.style.display = 'none';
            const freeDeliveryCard = document.getElementById('free-delivery-card');
            if (freeDeliveryCard) freeDeliveryCard.style.display = 'none';
            if (footerCta) footerCta.style.display = 'none';
            if (stickyCheckoutBtn) {
                stickyCheckoutBtn.disabled = true;
                stickyCheckoutBtn.style.opacity = '0.6';
            }

            // Sync checkout.html specific elements for empty state
            const chkContainer = document.getElementById('checkout-items-container');
            if (chkContainer) {
                chkContainer.innerHTML = '<div style="text-align:center; padding:20px; color:var(--text-secondary);">Your cart is empty</div>';
                document.getElementById('checkout-subtotal').textContent = '₹0';
                document.getElementById('checkout-total').textContent = '₹0';
                const chkDiscountRow = document.getElementById('checkout-discount-row');
                if (chkDiscountRow) chkDiscountRow.style.display = 'none';
                const placeBtn = document.getElementById('checkout-place-order-btn');
                const browseBtn = document.getElementById('checkout-empty-browse-btn');
                const mobileBar = document.getElementById('checkout-mobile-sticky-bar');
                if (placeBtn) placeBtn.style.display = 'none';
                if (browseBtn) browseBtn.style.display = 'block';
                if (mobileBar) mobileBar.style.display = 'none';
                document.body.classList.remove('has-checkout-mobile-bar');
            }
        } else {
            container.innerHTML = '';
            let subtotalAmount = 0;

            cart.forEach(item => {
                const priceNum = Number(item.price) || 0;
                const qtyNum = Number(item.quantity) || 0;
                const itemTotal = priceNum * qtyNum;
                subtotalAmount += itemTotal;

                const spicyTag = getSpicyChilliBadge(item, item.name);

                const cartItemCard = document.createElement('div');
                cartItemCard.className = 'cart-item-card';
                cartItemCard.innerHTML = `
                    <img src="${item.image || 'images/logo.png'}" alt="${item.name}" class="cart-item-img" onerror="this.src='images/logo.png'">
                    <div class="cart-item-info">
                        <div class="cart-item-title">${spicyTag ? spicyTag + ' ' : ''}${item.name}</div>
                        ${item.isCombo && item.note ? `<div style="font-size: 0.78rem; color: #f97316; margin-bottom: 6px;">${item.note}</div>` : ''}
                        <div class="cart-item-qty-pill">
                            <button class="cart-item-qty-btn" onclick="updateQuantity('${item.id}', -1)">−</button>
                            <span class="cart-item-qty-num">${item.quantity}</span>
                            <button class="cart-item-qty-btn" onclick="updateQuantity('${item.id}', 1)">+</button>
                        </div>
                    </div>
                    <div class="cart-item-right">
                        <div class="cart-item-price">₹${itemTotal}</div>
                        <button class="cart-item-remove" onclick="removeFromCart('${item.id}')" title="Remove item"><i class="far fa-trash-alt"></i></button>
                    </div>
                `;
                container.appendChild(cartItemCard);
            });

            if (appliedCoupon && appliedCoupon.type === 'PEPSI') {
                const cartItemCard = document.createElement('div');
                cartItemCard.className = 'cart-item-card';
                cartItemCard.innerHTML = `
                    <div style="width: 50px; height: 50px; background: rgba(74, 222, 128, 0.1); border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 24px; border: 1px dashed #4ade80;">🥤</div>
                    <div class="cart-item-info">
                        <div class="cart-item-title">Pepsi ×1 — FREE 🎁</div>
                        <div class="cart-item-price" style="color: #4ade80; font-size: 0.9rem;">₹0 (Free)</div>
                    </div>
                `;
                container.appendChild(cartItemCard);
            }



            // Update UI Details dynamically considering location logic
            let deliveryText = '';
            let noteHtml = '';
            let finalTotal = subtotalAmount;

            const checkoutDeliveryEl = document.getElementById('checkout-type-delivery');
            const orderTypeDelivery = document.getElementById('order-type-delivery');
            const isDelivery = checkoutDeliveryEl ? checkoutDeliveryEl.checked : (orderTypeDelivery ? orderTypeDelivery.checked : true);

            if (!isDelivery) {
                deliveryText = 'Pickup (Free)';
                finalTotal = subtotalAmount;
            } else if (deliveryStatus === 'AVAILABLE') {
                const currentRate = window.adminDeliveryRate || 30;
                const distanceVal = Math.round(deliveryCharge / currentRate);
                deliveryText = `₹${deliveryCharge} (${distanceVal} km)`;
                finalTotal += deliveryCharge;
            } else if (deliveryStatus === 'UNAVAILABLE') {
                deliveryText = `Not available`;
            } else if (deliveryStatus === 'CALCULATING') {
                deliveryText = `Calculating...`;
                noteHtml = `<div style="font-size: 0.8rem; color: var(--primary-color); margin-top: 4px; text-align: right;">Fetching location...</div>`;
            } else {
                deliveryText = `Not calculated`;
                noteHtml = `<div style="font-size: 0.8rem; color: #dc3545; margin-top: 4px; text-align: right;">*Delivery calculated at checkout</div>`;
            }

            // Apply Coupon Logic
            const couponSection = document.getElementById('coupon-section');
            const couponContainer = document.getElementById('coupon-container');
            const appliedDisplay = document.getElementById('applied-coupon-display');
            const discountRow = document.getElementById('discount-row');
            const msgEl = document.getElementById('coupon-message');

            if (couponSection) couponSection.style.display = 'block';

            let baseTotalAmount = finalTotal;
            let eligibilitySubtotal = cart.reduce((sum, item) => sum + (Number(item.price) * Number(item.quantity)), 0);

            if (appliedCoupon) {
                const minOrd = Number(appliedCoupon.minOrder || 0);
                if (minOrd > 0 && eligibilitySubtotal < minOrd) {
                    // Cart subtotal dropped below minOrder requirement
                    appliedCoupon = null;
                    discountAmount = 0;
                    localStorage.removeItem('littiWaleAppliedCoupon');
                    localStorage.removeItem('littiWaleDiscountAmount');
                    if (msgEl) {
                        msgEl.textContent = `Coupon removed: min order ₹${minOrd} required`;
                        msgEl.style.color = '#dc3545';
                    }
                } else {
                    const isFlat = (appliedCoupon.discountType || '').toLowerCase() === 'flat' || (appliedCoupon.type || '').toLowerCase() === 'flat';
                    if (isFlat) {
                        const flatVal = Number(appliedCoupon.discount || 0);
                        discountAmount = Math.min(flatVal, eligibilitySubtotal);
                    } else {
                        const pct = Number(appliedCoupon.discount || 0);
                        const maxCap = Number(appliedCoupon.maxDiscount || 0);
                        const calculatedDiscount = (eligibilitySubtotal * pct) / 100;
                        discountAmount = maxCap > 0 ? Math.min(calculatedDiscount, maxCap) : calculatedDiscount;
                    }
                    discountAmount = Math.round(discountAmount);
                }
            } else {
                discountAmount = 0;
            }

            const couponInfoContainer = document.getElementById('coupon-applied-info-container');
            const baseTotalRow = document.getElementById('cart-base-total-row');
            const finalTotalLabel = document.getElementById('cart-final-total-label');
            const cartBaseTotalAmount = document.getElementById('cart-base-total-amount');

            if (appliedCoupon && (discountAmount > 0 || appliedCoupon.type === 'PEPSI')) {
                finalTotal -= discountAmount;
                if (finalTotal < 0) finalTotal = 0;

                if (couponContainer) couponContainer.style.display = 'none';
                if (appliedDisplay) {
                    appliedDisplay.style.display = 'flex';
                    document.getElementById('applied-code-text').textContent = appliedCoupon.code;
                    const isFlat = (appliedCoupon.discountType || '').toLowerCase() === 'flat';
                    let desc = isFlat
                        ? `Flat ₹${appliedCoupon.discount} OFF`
                        : (appliedCoupon.maxDiscount > 0 ? `${appliedCoupon.discount}% OFF (Upto ₹${appliedCoupon.maxDiscount})` : `${appliedCoupon.discount}% OFF`);
                    document.getElementById('applied-discount-text').textContent = desc;
                }

                if (couponInfoContainer) {
                    couponInfoContainer.style.display = 'flex';
                    document.getElementById('cart-coupon-code-text').textContent = appliedCoupon.code;
                    document.getElementById('cart-discount-amount').textContent = `-₹${discountAmount}`;
                }

                if (baseTotalRow) baseTotalRow.style.display = 'flex';
                if (cartBaseTotalAmount) cartBaseTotalAmount.textContent = `₹${baseTotalAmount}`;
                if (finalTotalLabel) finalTotalLabel.textContent = 'Final Total';

            } else {
                if (couponContainer) couponContainer.style.display = 'block';
                if (appliedDisplay) appliedDisplay.style.display = 'none';

                if (couponInfoContainer) couponInfoContainer.style.display = 'none';
                if (baseTotalRow) baseTotalRow.style.display = 'none';
                if (finalTotalLabel) finalTotalLabel.textContent = 'Total';
            }

            // Auto Festive Treats Free-Gift Offer in Cart Drawer (checked on raw food subtotal before discount)
            const festiveState = typeof window.getFestiveOfferState === 'function' ? window.getFestiveOfferState(subtotalAmount) : null;
            if (festiveState && festiveState.isActive) {
                const nudgeHtml = buildFestiveNudgeCardHtml(festiveState);
                if (nudgeHtml) {
                    const nudgeWrap = document.createElement('div');
                    nudgeWrap.id = 'cart-festive-nudge';
                    nudgeWrap.innerHTML = nudgeHtml;
                    container.prepend(nudgeWrap);
                }
                if (festiveState.unlockedTier) {
                    const giftImg = resolveAssetUrl(festiveState.unlockedTier.image || '');
                    const giftCard = document.createElement('div');
                    giftCard.className = 'cart-item-card lw-cart-free-gift-card';
                    giftCard.innerHTML = `
                        ${giftImg
                            ? `<img src="${giftImg}" alt="${festiveState.unlockedTier.giftName}" class="cart-item-img" onerror="this.src='images/logo.png'">`
                            : `<div style="width: 56px; height: 56px; background: rgba(34, 197, 94, 0.12); border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 24px; border: 1px dashed #4ade80;">🎁</div>`}
                        <div class="cart-item-info">
                            <div class="cart-item-title" style="color:#86efac;">🎁 FREE ${festiveState.unlockedTier.giftName}</div>
                            <div style="font-size:0.75rem; color:#4ade80; font-weight:700; margin-top:2px;">${festiveState.title} • Unlocked on ₹${festiveState.unlockedTier.minAmount}+</div>
                        </div>
                        <div class="cart-item-right">
                            <div class="cart-item-price" style="color:#4ade80;">FREE</div>
                            <div style="font-size:0.72rem; color:#94a3b8; font-weight:700;">₹0</div>
                        </div>
                    `;
                    container.appendChild(giftCard);
                }
            }
            if (typeof renderMenuFreeGiftBanner === 'function') renderMenuFreeGiftBanner();

            if (subtotalEl && deliveryEl) {
                subtotalEl.textContent = `₹${subtotalAmount}`;
                deliveryEl.innerHTML = `<span>${deliveryText}</span>${noteHtml}`;
            }

            totalEl.textContent = `₹${finalTotal}`;

            summary.style.display = 'block';

            // Sync Sticky Bottom Action Bar Buttons
            if (footerCta) footerCta.style.display = 'flex';
            if (stickyCheckoutBtn) {
                stickyCheckoutBtn.disabled = false;
                stickyCheckoutBtn.style.opacity = '1';
            }
            if (checkoutBtnTotal) checkoutBtnTotal.textContent = `₹${finalTotal}`;

            // Sync checkout.html specific elements
            const chkContainer = document.getElementById('checkout-items-container');
            if (chkContainer) {
                chkContainer.innerHTML = '';
                cart.forEach(item => {
                    const priceNum = Number(item.price) || 0;
                    const qtyNum = Number(item.quantity) || 0;
                    const itemTotal = priceNum * qtyNum;
                    chkContainer.innerHTML += `
                        <div style="margin-bottom:10px;">
                            <div style="display:flex; justify-content:space-between;">
                                <span>${item.quantity}x ${item.name}</span>
                                <span>₹${itemTotal}</span>
                            </div>
                            ${item.isCombo && item.note ? `<div style="font-size: 0.8rem; color: #f4b400; margin-top: 2px;">${item.note}</div>` : ''}
                        </div>
                    `;
                });

                if (appliedCoupon && appliedCoupon.type === 'PEPSI') {
                    chkContainer.innerHTML += `
                        <div style="margin-bottom:10px;">
                            <div style="display:flex; justify-content:space-between;">
                                <span style="color: #4ade80; font-weight: bold;">1x Pepsi — FREE 🎁</span>
                                <span style="color: #4ade80;">₹0</span>
                            </div>
                        </div>
                    `;
                }

                const chkFestiveState = typeof window.getFestiveOfferState === 'function' ? window.getFestiveOfferState(subtotalAmount) : null;
                if (chkFestiveState && chkFestiveState.isActive) {
                    const chkNudge = buildFestiveNudgeCardHtml(chkFestiveState);
                    if (chkNudge) {
                        chkContainer.innerHTML = chkNudge + chkContainer.innerHTML;
                    }
                    if (chkFestiveState.unlockedTier) {
                        const chkGiftImg = resolveAssetUrl(chkFestiveState.unlockedTier.image || '');
                        chkContainer.innerHTML += `
                            <div class="lw-checkout-free-gift-row">
                                <div style="display:flex; align-items:center; gap:10px;">
                                    ${chkGiftImg ? `<img src="${chkGiftImg}" alt="${chkFestiveState.unlockedTier.giftName}" style="width:42px;height:42px;border-radius:8px;object-fit:cover;border:1px solid #4ade80;">` : `<span style="font-size:22px;">🎁</span>`}
                                    <div>
                                        <div style="color:#4ade80; font-weight:800; font-size:0.9rem;">1x FREE ${chkFestiveState.unlockedTier.giftName}</div>
                                        <div style="color:#94a3b8; font-size:0.75rem;">${chkFestiveState.title} • Unlocked on ₹${chkFestiveState.unlockedTier.minAmount}+</div>
                                    </div>
                                </div>
                                <span style="color:#4ade80; font-weight:900;">FREE (₹0)</span>
                            </div>
                        `;
                    }
                }

                document.getElementById('checkout-subtotal').textContent = `₹${subtotalAmount}`;

                const chkDiscountRow = document.getElementById('checkout-discount-row');
                if (appliedCoupon && chkDiscountRow) {
                    chkDiscountRow.style.display = 'flex';
                    const discEl = document.getElementById('checkout-discount');
                    if (appliedCoupon.type === 'PEPSI') {
                        discEl.textContent = `-₹${discountAmount} (Free Pepsi)`;
                        discEl.style.fontSize = '0.9rem';
                    } else {
                        discEl.textContent = `-₹${discountAmount}`;
                        discEl.style.fontSize = '';
                    }
                } else if (chkDiscountRow) {
                    chkDiscountRow.style.display = 'none';
                }

                const chkDeliveryEl = document.getElementById('checkout-delivery');
                if (chkDeliveryEl) chkDeliveryEl.textContent = deliveryText;

                const chkTotalEl = document.getElementById('checkout-total');
                if (chkTotalEl) chkTotalEl.textContent = `₹${finalTotal}`;

                const placeBtn = document.getElementById('checkout-place-order-btn');
                const browseBtn = document.getElementById('checkout-empty-browse-btn');
                const mobileBar = document.getElementById('checkout-mobile-sticky-bar');
                const mobileTotal = document.getElementById('checkout-mobile-total');
                if (placeBtn) placeBtn.style.display = 'block';
                if (browseBtn) browseBtn.style.display = 'none';
                if (mobileTotal) mobileTotal.textContent = `₹${finalTotal}`;
                if (mobileBar) mobileBar.style.display = '';
                document.body.classList.add('has-checkout-mobile-bar');
            }
        }

        syncMenuWithCart();
        if (typeof window.renderPendingUpiResumeBanner === 'function') {
            window.renderPendingUpiResumeBanner();
        }
    }

    function syncMenuWithCart() {
        document.querySelectorAll('.menu-card').forEach(card => {
            const hfWrapper = card.querySelector('.half-full-wrapper');
            const mobAdd = card.querySelector('.mob-add-btn');
            const mobQty = card.querySelector('.mob-qty-ctrl');
            const mobValSpan = card.querySelector('.mq-val');

            // 1. Dual Variant Card (Half/Full or Options)
            if (hfWrapper) {
                const valSpans = hfWrapper.querySelectorAll('.hf-value');
                if (valSpans.length === 2) {
                    const v1Id = valSpans[0].id.replace('hf-val-', '');
                    const v2Id = valSpans[1].id.replace('hf-val-', '');
                    const baseId = v1Id.replace(/-half|_half|-full|_full|-opt1|-opt2/g, '');

                    const v1Qty = cart.find(i => i.id === v1Id)?.quantity || 0;
                    const v2Qty = cart.find(i => i.id === v2Id)?.quantity || 0;

                    // Sync desktop values
                    valSpans[0].textContent = v1Qty;
                    valSpans[1].textContent = v2Qty;

                    // Calculate total quantity in cart for this dish
                    let total = 0;
                    cart.forEach(item => {
                        const itId = String(item.id || '');
                        if (itId === v1Id || itId === v2Id || itId === baseId || itId.startsWith(baseId + '_') || itId.startsWith(baseId + '-')) {
                            total += Number(item.quantity) || 0;
                        }
                    });

                    if (mobAdd && mobQty) {
                        if (total > 0) {
                            mobAdd.classList.add('hidden');
                            mobAdd.style.display = 'none';
                            mobQty.classList.add('active');
                            mobQty.style.display = 'flex';
                            if (mobValSpan) mobValSpan.textContent = total;
                        } else {
                            mobAdd.classList.remove('hidden');
                            mobAdd.style.display = 'flex';
                            mobQty.classList.remove('active');
                            mobQty.style.display = 'none';
                            if (mobValSpan) mobValSpan.textContent = '0';
                        }
                    }
                }
            }
            // 2. Standard Single Item Card
            else {
                const deskAdd = card.querySelector('[id^="menu-add-btn-"]');
                const deskCtrl = card.querySelector('[id^="menu-qty-ctrl-"]');
                const deskVal = card.querySelector('[id^="menu-qty-val-"]');

                // Extract standard item ID or variant base ID
                let fullId = card._mobVariantBaseId || card._mobStdItemId;
                if (!fullId && deskAdd) {
                    fullId = deskAdd.id.replace('menu-add-btn-', '');
                }
                if (!fullId && mobAdd && mobAdd.id) {
                    fullId = mobAdd.id.replace('mob-add-', '');
                }

                if (fullId) {
                    let totalQty = 0;
                    if (card._mobVariantGroupKey && window.allGroupedMenu && window.allGroupedMenu[card._mobVariantGroupKey]) {
                        const grp = window.allGroupedMenu[card._mobVariantGroupKey];
                        if (Array.isArray(grp.customVariants)) {
                            grp.customVariants.forEach(cv => {
                                const cItem = cart.find(i => i.id === cv.id);
                                if (cItem) totalQty += Number(cItem.quantity) || 0;
                            });
                        }
                    }
                    cart.forEach(item => {
                        const itId = String(item.id || '');
                        if (itId === fullId || itId.startsWith(fullId + '_') || itId.startsWith(fullId + '-')) {
                            if (!card._mobVariantGroupKey || !window.allGroupedMenu?.[card._mobVariantGroupKey]?.customVariants?.some(cv => cv.id === itId)) {
                                totalQty += (Number(item.quantity) || 0);
                            }
                        }
                    });

                    // Sync Desktop buttons
                    if (deskAdd && deskCtrl) {
                        if (totalQty > 0) {
                            deskAdd.style.display = 'none';
                            deskCtrl.style.display = 'flex';
                            if (deskVal) deskVal.textContent = totalQty;
                        } else {
                            deskAdd.style.display = 'block';
                            deskCtrl.style.display = 'none';
                        }
                    }

                    // Sync Mobile buttons
                    if (mobAdd && mobQty) {
                        if (totalQty > 0) {
                            mobAdd.classList.add('hidden');
                            mobAdd.style.display = 'none';
                            mobQty.classList.add('active');
                            mobQty.style.display = 'flex';
                            if (mobValSpan) mobValSpan.textContent = totalQty;
                        } else {
                            mobAdd.classList.remove('hidden');
                            mobAdd.style.display = 'flex';
                            mobQty.classList.remove('active');
                            mobQty.style.display = 'none';
                            if (mobValSpan) mobValSpan.textContent = '0';
                        }
                    }
                }
            }
        });
    }

    function setupCartDrawer() {
        if (document.getElementById('cart-drawer')) return;

        const drawerHTML = `
            <div id="cart-drawer" class="cart-drawer">
                <div id="cart-overlay" class="cart-overlay"></div>
                <div class="cart-panel">
                    <div class="cart-header">
                        <h2>Your Cart</h2>
                        <button id="close-cart-btn" class="close-btn">&times;</button>
                    </div>
                    <div class="cart-body" id="cart-drawer-body">
                        <div id="cart-items-container" class="cart-items">
                            <div class="empty-cart-msg">Your cart is empty</div>
                        </div>
                        
                        <div id="restaurant-note-section" style="display: none; margin-top: 15px; margin-bottom: 15px;">
                            <div id="restaurant-note-preview" style="display: none; background: rgba(255,255,255,0.05); padding: 10px 15px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.2); margin-bottom: 10px; font-size: 0.9rem; color: var(--text-secondary);">
                                <strong>📝 Note:</strong> <span id="restaurant-note-text"></span>
                            </div>
                            <button id="add-note-btn" class="btn btn-outline btn-block" style="border-style: dashed; padding: 10px;">
                                <i class="fas fa-edit"></i> <span id="add-note-btn-text">Add Restaurant Note</span>
                            </button>
                        </div>

                        <div id="coupon-section" style="display: none; margin-bottom: 15px;">
                            <div id="coupon-container">
                                <div style="display: flex; gap: 10px; margin-bottom: 5px;">
                                    <input type="text" id="coupon-input" class="form-control" placeholder="Enter Coupon Code" style="flex: 1; text-transform: uppercase;">
                                    <button id="apply-coupon-btn" class="btn btn-outline" style="white-space: nowrap;">Apply</button>
                                </div>
                                <div id="coupon-message" style="font-size: 0.85rem; padding: 5px;"></div>
                                <div style="text-align: right; margin-top: 5px;">
                                    <button id="view-all-coupons-btn" style="background: none; border: none; color: var(--primary-color); font-size: 0.9rem; cursor: pointer; text-decoration: underline;">View All Coupons</button>
                                </div>
                            </div>
                            <div id="applied-coupon-display" style="display: none; justify-content: space-between; margin-bottom: 5px; color: #4ade80; background: rgba(74, 222, 128, 0.1); padding: 10px; border-radius: 8px; align-items: center;">
                                 <div>
                                     <div style="font-weight: bold;"><i class="fas fa-tag"></i> <span id="applied-code-text"></span> Applied</div>
                                     <div style="font-size: 0.85rem;" id="applied-discount-text"></div>
                                 </div>
                                 <button id="remove-coupon-btn" style="background: none; border: none; color: #dc3545; cursor: pointer; font-size: 1.2rem;"><i class="fas fa-times"></i></button>
                            </div>
                        </div>



                        <div class="cart-summary-box" id="cart-summary" style="display: none;">
                            <div class="cart-summary-row">
                                <span>Subtotal</span>
                                <span id="cart-subtotal-amount">₹0</span>
                            </div>
                            <div class="cart-summary-row" id="cart-delivery-row">
                                <span>Delivery Fee</span>
                                <div id="cart-delivery-amount">Not calculated</div>
                            </div>
                            <div id="cart-base-total-row" class="cart-summary-row" style="display: none;">
                                <span>Subtotal</span>
                                <span id="cart-base-total-amount">₹0</span>
                            </div>
                            <div id="coupon-applied-info-container" class="cart-summary-row discount-row" style="display: none;">
                                <span>Discount (<span id="cart-coupon-code-text"></span>)</span>
                                <span id="cart-discount-amount">-₹0</span>
                            </div>
                            <div class="cart-summary-row total-row">
                                <span id="cart-final-total-label">Total</span>
                                <span id="cart-total-amount" class="total-amount">₹0</span>
                            </div>
                            
                            <div class="order-type-selection" style="margin-top: 15px; margin-bottom: 10px;">
                                <label style="display:block; font-weight:600; font-size:0.85rem; color:#9ca3af; margin-bottom:8px;">Order Type:</label>
                                <div style="display:flex; gap:10px;">
                                    <label style="flex:1; background:rgba(255,255,255,0.06); color:#ffffff; padding:8px 12px; border-radius:10px; border:1px solid rgba(255,255,255,0.1); text-align:center; cursor:pointer; font-size:0.85rem;" class="order-type-label">
                                        <input type="radio" name="orderType" id="order-type-delivery" value="delivery" checked style="margin-right:5px; accent-color: #f97316;"> Delivery
                                    </label>
                                    <label style="flex:1; background:rgba(255,255,255,0.06); color:#ffffff; padding:8px 12px; border-radius:10px; border:1px solid rgba(255,255,255,0.1); text-align:center; cursor:pointer; font-size:0.85rem;" class="order-type-label">
                                        <input type="radio" name="orderType" id="order-type-takeaway" value="takeaway" style="margin-right:5px; accent-color: #f97316;"> Takeaway
                                    </label>
                                </div>
                            </div>
                            
                            <div style="text-align: right; margin-top: 10px;">
                                <button id="clear-cart-btn" style="background: none; border: none; color: #9ca3af; font-size: 0.8rem; cursor: pointer; text-decoration: underline;">Clear Cart</button>
                            </div>
                        </div>
                    </div>

                    <!-- Sticky Bottom Action Bar matching reference layout -->
                    <div class="cart-footer-cta" id="cart-footer-cta" style="display: none;">
                        <button type="button" class="btn-view-menu" id="cart-btn-view-menu" onclick="document.getElementById('close-cart-btn')?.click(); if(!window.location.pathname.includes('/menu')) window.location.href='/menu';">View Menu</button>
                        <button type="button" id="checkout-btn" class="btn-checkout-primary">
                            Checkout • <span id="checkout-btn-total">₹0</span>
                        </button>
                    </div>
                </div>
            </div>

            <!-- Restaurant Note Modal -->
            <div id="restaurant-note-modal" class="payment-modal">
                <div class="payment-modal-content">
                    <span id="close-note-modal" class="close-btn" style="position: absolute; right: 15px; top: 15px;">&times;</span>
                    <h3 class="text-center mb-2" style="font-family: var(--font-heading);"><i class="fas fa-sticky-note"></i> Restaurant Note</h3>
                    <textarea id="restaurant-note-input" class="form-control" rows="3" placeholder="Any special instructions? (Max 120 chars)" maxlength="120"></textarea>
                    <button id="save-note-btn" class="btn btn-primary btn-block mt-3 py-3">Save Note</button>
                    <button id="remove-note-btn" class="btn btn-outline btn-block mt-2 py-3" style="display:none; border-color:#dc3545; color:#dc3545;">Remove Note</button>
                </div>
            </div>

            <!-- Options Modal -->
            <div id="options-modal" class="payment-modal">
                <div class="payment-modal-content">
                    <span id="close-options-modal" class="close-btn" style="position: absolute; right: 15px; top: 15px;">&times;</span>
                    <h3 class="text-center mb-2" style="font-family: var(--font-heading);">Select Option</h3>
                    <p class="text-center" style="color:var(--text-secondary); margin-bottom:15px;" id="options-item-name"></p>
                    <div id="options-container" style="display:flex; flex-direction:column; gap:10px;">
                    </div>
                </div>
            </div>

            <!-- Coupons Modal (High Z-Index above Cart Drawer) -->
            <div id="coupons-modal" class="payment-modal" style="z-index: 100000; display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.85); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); align-items: center; justify-content: center; padding: 16px; box-sizing: border-box;">
                <div class="payment-modal-content" style="max-height: 85vh; overflow-y: auto; max-width: 480px; width: 100%; border-radius: 20px; background: #14141c; border: 1px solid rgba(255,255,255,0.15); box-shadow: 0 25px 70px rgba(0,0,0,0.95); padding: 24px; position: relative;">
                    <span id="close-coupons-modal" class="close-btn" style="position: absolute; right: 18px; top: 18px; font-size: 24px; cursor: pointer; color: #94a3b8;">&times;</span>
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
                        <span style="font-size: 24px;">🏷️</span>
                        <div>
                            <h3 style="font-family: var(--font-heading); font-size: 1.25rem; color: #fff; margin: 0;">Available Coupons</h3>
                            <div style="font-size: 12px; color: var(--text-secondary); margin-top: 2px;">Apply exclusive discount codes for your order</div>
                        </div>
                    </div>
                    <div class="divider" style="margin-bottom: 16px;"></div>
                    <div id="all-coupons-container" style="display: flex; flex-direction: column; gap: 12px;">
                        <!-- Coupons injected here -->
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', drawerHTML);

        const cartDrawer = document.getElementById('cart-drawer');

        // Modal Handlers (Note & Options)
        const optionsModal = document.getElementById('options-modal');
        document.getElementById('close-options-modal')?.addEventListener('click', () => {
            if (optionsModal) optionsModal.classList.remove('show');
        });
        optionsModal?.addEventListener('click', (e) => {
            if (e.target === optionsModal) {
                optionsModal.classList.remove('show');
            }
        });

        const updateNoteUI = () => {
            const btnText = document.getElementById('add-note-btn-text');
            const addBtn = document.getElementById('add-note-btn');
            const previewContainer = document.getElementById('restaurant-note-preview');
            const previewText = document.getElementById('restaurant-note-text');

            if (restaurantNote) {
                if (btnText) btnText.textContent = 'Edit Restaurant Note';
                if (addBtn) {
                    addBtn.style.borderStyle = 'solid';
                    addBtn.style.borderColor = 'var(--primary-color)';
                }
                if (previewContainer && previewText) {
                    previewText.textContent = restaurantNote;
                    previewContainer.style.display = 'block';
                }
            } else {
                if (btnText) btnText.textContent = 'Add Restaurant Note';
                if (addBtn) {
                    addBtn.style.borderStyle = 'dashed';
                    addBtn.style.borderColor = '';
                }
                if (previewContainer) {
                    previewContainer.style.display = 'none';
                }
            }

            const checkoutNotesInput = document.getElementById('checkout-notes');
            if (checkoutNotesInput) {
                checkoutNotesInput.value = restaurantNote || '';
            }
        };

        const globalCheckoutNotes = document.getElementById('checkout-notes');
        if (globalCheckoutNotes) {
            globalCheckoutNotes.addEventListener('input', (e) => {
                restaurantNote = e.target.value.substring(0, 120);
                const drawerInput = document.getElementById('restaurant-note-input');
                if (drawerInput) drawerInput.value = restaurantNote;
                if (typeof updateNoteUI === 'function') updateNoteUI();
            });
        }

        const noteModal = document.getElementById('restaurant-note-modal');
        document.getElementById('add-note-btn')?.addEventListener('click', () => {
            document.getElementById('restaurant-note-input').value = restaurantNote || '';
            document.getElementById('remove-note-btn').style.display = restaurantNote ? 'block' : 'none';
            if (noteModal) noteModal.classList.add('show');
        });
        document.getElementById('close-note-modal')?.addEventListener('click', () => {
            if (noteModal) noteModal.classList.remove('show');
        });
        document.getElementById('save-note-btn')?.addEventListener('click', () => {
            const val = document.getElementById('restaurant-note-input').value.trim();
            restaurantNote = val ? val.substring(0, 120) : '';
            if (typeof updateNoteUI === 'function') updateNoteUI();
            if (noteModal) noteModal.classList.remove('show');
        });
        document.getElementById('remove-note-btn')?.addEventListener('click', () => {
            restaurantNote = '';
            document.getElementById('restaurant-note-input').value = '';
            if (typeof updateNoteUI === 'function') updateNoteUI();
            if (noteModal) noteModal.classList.remove('show');
        });

        // Coupon Handlers
        document.getElementById('apply-coupon-btn')?.addEventListener('click', async () => {
            const codeInput = document.getElementById('coupon-input');
            const code = (codeInput?.value || '').trim().toUpperCase();
            if (!code) return;

            const msgEl = document.getElementById('coupon-message');
            if (msgEl) {
                msgEl.textContent = 'Applying...';
                msgEl.style.color = 'var(--text-secondary)';
            }

            console.log("Applying coupon code:", code);

            // Ensure live coupons are loaded from Admin API
            if (!availableCoupons || availableCoupons.length === 0) {
                await window.loadLiveCoupons();
            }

            const coupon = (availableCoupons || []).find(c => c.code.toUpperCase() === code && c.active === true);

            if (!coupon) {
                if (msgEl) {
                    msgEl.textContent = 'Invalid or Inactive Coupon Code';
                    msgEl.style.color = '#dc3545';
                }
                return;
            }

            // Check minOrder requirement against items subtotal
            const subtotal = cart.reduce((sum, item) => sum + (Number(item.price) * Number(item.quantity)), 0);
            if (coupon.minOrder && subtotal < coupon.minOrder) {
                const diff = coupon.minOrder - subtotal;
                if (msgEl) {
                    msgEl.textContent = `Min order ₹${coupon.minOrder} required. Add ₹${diff} more to apply ${coupon.code}!`;
                    msgEl.style.color = '#dc3545';
                }
                return;
            }

            appliedCoupon = coupon;
            console.log("Coupon applied successfully from Live Admin API:", coupon);

            // Persist coupon state
            localStorage.setItem('littiWaleAppliedCoupon', JSON.stringify(coupon));

            if (codeInput) codeInput.value = '';
            updateCartUI();
            localStorage.setItem('littiWaleDiscountAmount', discountAmount);

            if (msgEl) {
                msgEl.textContent = `🎉 ${coupon.code} applied! You saved ₹${discountAmount}!`;
                msgEl.style.color = '#4ade80';
            }
        });

        document.getElementById('remove-coupon-btn')?.addEventListener('click', () => {
            appliedCoupon = null;
            discountAmount = 0;
            localStorage.removeItem('littiWaleAppliedCoupon');
            localStorage.removeItem('littiWaleDiscountAmount');
            const msgEl = document.getElementById('coupon-message');
            if (msgEl) msgEl.textContent = '';
            updateCartUI();
        });

        // View All Coupons Modal Logic (100% Live Admin Source)
        const couponsModal = document.getElementById('coupons-modal');
        document.getElementById('view-all-coupons-btn')?.addEventListener('click', async () => {
            if (!couponsModal) return;
            const container = document.getElementById('all-coupons-container');
            if (container) container.innerHTML = '<p class="text-center" style="color: var(--text-secondary); padding: 15px;">Loading available coupons...</p>';

            couponsModal.style.display = 'flex';
            couponsModal.classList.add('show');

            console.log("Fetching all live coupons from Admin API for modal...");
            if (!availableCoupons || availableCoupons.length === 0) {
                await window.loadLiveCoupons();
            }

            if (!container) return;
            container.innerHTML = '';
            const activeCoupons = (availableCoupons || []).filter(c => c.active === true);
            const subtotal = cart.reduce((sum, item) => sum + (Number(item.price) * Number(item.quantity)), 0);

            if (activeCoupons.length === 0) {
                container.innerHTML = '<p class="text-center" style="color: var(--text-secondary); padding:20px;">No promotional coupons available currently</p>';
            } else {
                activeCoupons.forEach(coupon => {
                    const isPct = (coupon.discountType || '').toLowerCase() === 'percentage' || (coupon.type || '').toLowerCase() === 'percent';
                    const isEligible = (!coupon.minOrder || subtotal >= coupon.minOrder);
                    const diff = coupon.minOrder ? Math.max(0, coupon.minOrder - subtotal) : 0;

                    const discountBadge = isPct
                        ? `<span style="background:rgba(240,78,35,0.15); color:var(--brand-orange,#f97316); border:1px solid rgba(240,78,35,0.3); padding:2px 8px; border-radius:4px; font-weight:800; font-size:11px;">% ${coupon.discount}% OFF${coupon.maxDiscount > 0 ? ` (UPTO ₹${coupon.maxDiscount})` : ''}</span>`
                        : `<span style="background:rgba(34,197,94,0.15); color:#4ade80; border:1px solid rgba(34,197,94,0.3); padding:2px 8px; border-radius:4px; font-weight:800; font-size:11px;">₹ FLAT ₹${coupon.discount} OFF</span>`;

                    const desc = coupon.description || (isPct
                        ? `Get upto ${coupon.discount}% OFF on orders above ₹${coupon.minOrder || 0}`
                        : `Flat ₹${coupon.discount} OFF on orders above ₹${coupon.minOrder || 0}`);

                    const btnHtml = isEligible
                        ? `<button class="btn btn-primary select-modal-coupon-btn" data-code="${coupon.code}" style="padding: 7px 18px; font-size:0.85rem; font-weight:800; cursor:pointer; background:var(--brand-orange,#f97316); border:none; border-radius:8px; color:#fff;">APPLY</button>`
                        : `<button class="btn btn-outline select-modal-coupon-btn" data-code="${coupon.code}" style="padding: 7px 12px; font-size:0.8rem; font-weight:700; border-color:rgba(255,255,255,0.2); color:#9ca3af; border-radius:8px; cursor:pointer;" title="Add ₹${diff} more to cart">Add +₹${diff}</button>`;

                    const html = `
                        <div style="border: 1px dashed ${isEligible ? 'var(--primary-color, #f4b400)' : 'rgba(255,255,255,0.15)'}; background: rgba(255,255,255,0.03); padding: 14px 16px; border-radius: 14px; display: flex; justify-content: space-between; align-items: center; gap:12px;">
                            <div style="flex:1;">
                                <div style="display:flex; align-items:center; gap:8px; margin-bottom: 4px;">
                                    <span style="font-weight: 900; font-size: 1.1rem; font-family:monospace; color: var(--primary-color, #f4b400); letter-spacing:0.5px;">${coupon.code}</span>
                                    ${discountBadge}
                                </div>
                                <div style="color: #cbd5e1; font-size: 0.85rem; line-height:1.4;">
                                    ${desc}
                                </div>
                                ${coupon.minOrder ? `<div style="color: #94a3b8; font-size: 0.75rem; margin-top: 4px;">Min Order Requirement: ₹${coupon.minOrder}</div>` : ''}
                            </div>
                            <div style="flex-shrink:0;">
                                ${btnHtml}
                            </div>
                        </div>
                    `;
                    container.insertAdjacentHTML('beforeend', html);
                });

                document.querySelectorAll('.select-modal-coupon-btn').forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        const code = e.currentTarget.getAttribute('data-code');
                        console.log("Coupon selected from modal:", code);

                        const codeInput = document.getElementById('coupon-input');
                        if (codeInput) {
                            codeInput.value = code;
                        }

                        if (couponsModal) {
                            couponsModal.style.display = 'none';
                            couponsModal.classList.remove('show');
                        }

                        // Automatically trigger apply
                        const applyBtn = document.getElementById('apply-coupon-btn');
                        if (applyBtn) applyBtn.click();
                    });
                });
            }
        });

        const closeCouponsModal = () => {
            if (couponsModal) {
                couponsModal.style.display = 'none';
                couponsModal.classList.remove('show');
            }
        };

        document.getElementById('close-coupons-modal')?.addEventListener('click', closeCouponsModal);
        couponsModal?.addEventListener('click', (e) => {
            if (e.target === couponsModal) closeCouponsModal();
        });

        const closeBtn = document.getElementById('close-cart-btn');
        const overlay = document.getElementById('cart-overlay');

        document.getElementById('order-type-delivery')?.addEventListener('change', updateCartUI);
        document.getElementById('order-type-takeaway')?.addEventListener('change', updateCartUI);

        function syncStickyCartBarVisibility() {
            const stickyCartBar = document.getElementById('lw-sticky-cart-bar');
            if (!stickyCartBar) return;
            const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
            const isOpen = cartDrawer.classList.contains('open');
            stickyCartBar.style.display = (totalItems > 0 && !isOpen) ? 'flex' : 'none';
            document.body.classList.toggle('has-sticky-cart', totalItems > 0 && !isOpen);
        }

        function toggleCart() {
            const willOpen = !cartDrawer.classList.contains('open');
            cartDrawer.classList.toggle('open');
            document.body.style.overflow = willOpen ? 'hidden' : '';
            syncStickyCartBarVisibility();
        }

        if (closeBtn) closeBtn.addEventListener('click', toggleCart);
        if (overlay) overlay.addEventListener('click', toggleCart);

        // Ensure buttons toggle the drawer
        document.querySelectorAll('.cart-link, .nav-cart-btn, .cart-fab').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                toggleCart();
            });
        });

        document.getElementById('lw-sticky-view-cart-btn')?.addEventListener('click', () => {
            cartDrawer.classList.add('open');
            document.body.style.overflow = 'hidden';
            syncStickyCartBarVisibility();
        });

        const clearBtn = document.getElementById('clear-cart-btn');
        const clearBtnGlobal = document.getElementById('clear-cart-global');

        const handleClearCart = async () => {
            const confirmed = await window.showConfirm('Are you sure you want to clear your cart?', {
                title: 'Clear Cart',
                icon: '🗑️',
                okText: 'Yes, Clear',
                cancelText: 'Keep it',
                type: 'danger'
            });
            if (confirmed) {
                // Mobile specific: dismiss toast on cart clear
                if (toast.isMobile) {
                    toast.dismiss(TOAST_ID);
                    toast.log("dismiss", "success", "Cleared on cart reset");
                }

                cart = [];
                restaurantNote = '';
                appliedCoupon = null;
                discountAmount = 0;
                try {
                    localStorage.removeItem('littiWaleAppliedCoupon');
                    localStorage.removeItem('littiWaleDiscountAmount');
                    localStorage.removeItem('lw_pending_upi_order');
                    localStorage.removeItem('paymentInitiated');
                    localStorage.removeItem('paymentSharedPending');
                    localStorage.removeItem('restaurantConfirmPending');
                } catch (e) { }
                if (typeof updateNoteUI === 'function') updateNoteUI();
                saveCart();
                updateCartUI();

                if (window.location.pathname.includes('checkout.html')) {
                    location.reload();
                }
            }
        };

        if (clearBtn) {
            clearBtn.addEventListener('click', handleClearCart);
        }

        if (clearBtnGlobal) {
            clearBtnGlobal.addEventListener('click', handleClearCart);
        }



        // Clean up obsolete legacy payment modal flags from older versions
        try {
            localStorage.removeItem('paymentInitiated');
            localStorage.removeItem('paymentSharedPending');
            localStorage.removeItem('restaurantConfirmPending');
        } catch (e) { }

        // Delivery Info Modal HTML Injection
        if (!document.getElementById('delivery-info-modal')) {
            const deliveryInfoModalHTML = `
                <div id="delivery-info-modal" class="payment-modal" style="z-index: 99999;">
                    <div class="payment-modal-content" style="text-align:center;">
                        <span id="close-delivery-info-modal" class="close-btn" style="position: absolute; right: 15px; top: 15px; cursor:pointer;">&times;</span>
                        <h3 style="font-family: var(--font-heading); margin-bottom:15px; color:#f59e0b;">⚠️ Important Payment Info</h3>
                        <p style="font-size: 1.05rem; font-weight: bold; margin-bottom:10px;">You have not paid delivery charges.</p>
                        <p style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom:18px;">You can pay the full amount now or pay only for food items now and delivery charge to the rider.</p>
                        <div style="display:flex; flex-direction:column; gap:10px; margin-top:16px;">
                            <button id="payDeliveryNow" class="btn btn-primary btn-block py-3">Pay delivery now</button>
                            <button id="payAtDelivery" class="btn btn-outline btn-block py-3">Pay at delivery time</button>
                            <button id="btn-delivery-info-back" class="btn btn-outline btn-block" style="border:none; text-decoration:underline; margin-top:4px;">Back</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', deliveryInfoModalHTML);

            const deliveryInfoModal = document.getElementById('delivery-info-modal');
            const returnFromDeliveryInfo = () => {
                deliveryInfoModal?.classList.remove('show');
                paymentModal.classList.add('show');
                showStep(step2);
            };
            deliveryInfoModal?.addEventListener('click', (e) => {
                if (e.target === deliveryInfoModal) returnFromDeliveryInfo();
            });

            document.body.addEventListener('click', (e) => {
                if (e.target && (e.target.id === 'close-delivery-info-modal' || e.target.id === 'btn-delivery-info-back')) {
                    returnFromDeliveryInfo();
                }
                if (e.target && e.target.id === 'payDeliveryNow') {
                    deliveryInfoModal?.classList.remove('show');
                    paymentModal.classList.add('show');
                    selectedPaymentMode = 'full';
                    enterUpiStep3(currentOrderTotal);
                }
                if (e.target && e.target.id === 'payAtDelivery') {
                    deliveryInfoModal?.classList.remove('show');
                    paymentModal.classList.add('show');
                    selectedPaymentMode = 'items';
                    let itemsToPay = currentOrderSubtotal;
                    if (appliedCoupon) {
                        itemsToPay = Math.max(0, currentOrderSubtotal - discountAmount);
                    }
                    enterUpiStep3(itemsToPay);
                }
            });
        }

        // Payment Modal HTML Injection
        if (!document.getElementById('payment-modal')) {
            const paymentModalHTML = `
                <div id="payment-modal" class="payment-modal">
                    <div class="payment-modal-content">
                        <span id="close-payment-modal" class="close-btn" style="position: absolute; right: 15px; top: 15px;">&times;</span>
                        
                        <div id="payment-step-1" class="payment-step">
                            <h3 class="text-center mb-2" style="font-family: var(--font-heading);">Select Payment Method</h3>
                            <div class="divider" style="margin-bottom:1.5rem;"></div>
                            <button id="btn-pay-now" class="btn btn-primary btn-block mb-3 py-3" style="font-size:1.1rem;">Pay Now (UPI)</button>
                            <button id="btn-cod" class="btn btn-outline btn-block mb-2 py-3" style="font-size:1.1rem;">Cash on Delivery (COD)</button>
                        </div>
                        
                        <div id="payment-step-2" class="payment-step" style="display: none;">
                            <h3 class="text-center mb-2" style="font-family: var(--font-heading);">Payment Details</h3>
                            <div class="divider" style="margin-bottom:1.5rem;"></div>
                            <div id="payment-delivery-warning" style="background-color: rgba(244,180,0,0.15); color: var(--primary-color); padding: 10px; border-radius: 8px; margin-bottom: 15px; border-left: 4px solid var(--primary-color); font-size:0.85rem; font-weight:bold; display:none;"></div>
                            <button id="btn-pay-items" class="btn btn-outline btn-block mb-3 py-3" style="font-size:1.1rem;">Pay for Items Only (₹<span id="pay-items-amount">0</span>)</button>
                            <button id="btn-pay-full" class="btn btn-primary btn-block mb-2 py-3" style="font-size:1.1rem;">Pay Full (Items + Delivery) (₹<span id="pay-full-amount">0</span>)</button>
                            <button id="btn-back-step-1" class="btn btn-outline btn-block mt-4" style="border:none; text-decoration:underline;">Back</button>
                        </div>
                        
                        <div id="payment-step-3" class="payment-step" style="display: none; text-align: center;">
                            <div id="upi-order-status-badge" style="display:inline-flex; align-items:center; gap:6px; padding:5px 12px; border-radius:20px; font-size:0.78rem; font-weight:700; margin-bottom:10px; background:rgba(245,158,11,0.15); color:#fbbf24; border:1px solid rgba(245,158,11,0.35);">
                                <i class="fas fa-spinner fa-spin"></i> Registering your order...
                            </div>
                            <h3 style="font-family: var(--font-heading); margin-bottom:10px;">Scan or Pay: ₹<span id="final-pay-amount">0</span></h3>
                            <div style="background:rgba(255,255,255,0.05); padding:15px; border-radius:12px; margin-bottom:12px;">
                                <img src="images/upi-qr.webp" alt="UPI QR Code" style="width: 200px; height: 200px; margin: 0 auto; border-radius:10px; box-shadow:var(--shadow-sm);">
                            </div>
                            <p style="font-size: 1.05rem; font-weight: 700; margin-bottom: 10px; color:var(--text-primary);">UPI: manjukarmakar3-2@okaxis</p>
                            <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap; margin-bottom:14px;">
                                <button id="btn-copy-upi" type="button" class="btn btn-outline" style="font-size: 0.85rem; padding: 7px 16px; border-radius: 20px; width:auto; border-width:2px; font-weight:600;">Copy UPI ID</button>
                                <a id="btn-open-upi-app" href="upi://pay?pa=manjukarmakar3-2@okaxis&pn=Littiwale&cu=INR" class="btn btn-primary" style="font-size: 0.85rem; padding: 7px 16px; border-radius: 20px; width:auto; font-weight:700; text-decoration:none; color:#000;">Pay via UPI App</a>
                            </div>
                            
                            <div style="background-color: rgba(244,180,0,0.15); padding: 12px; border-radius: 8px; margin-bottom: 16px; border-left: 4px solid var(--primary-color); text-align:left;">
                                <p style="color: var(--primary-color); font-size: 0.88rem; font-weight: bold; margin-bottom: 4px;">⚠️ Payment Screenshot Required</p>
                                <p style="color: #e0e0e0; font-size: 0.82rem; line-height:1.4;">After paying, tap <strong>I have paid</strong> below to attach your screenshot on WhatsApp &amp; track your order.</p>
                            </div>
                            
                            <button id="btn-i-have-paid" class="btn btn-whatsapp btn-block py-3" style="font-size:1.05rem;">
                                <i class="fab fa-whatsapp"></i> I have paid — Send Screenshot
                            </button>
                            <button id="btn-back-step-2" class="btn btn-outline btn-block mt-3" style="border:none; text-decoration:underline;">Back</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', paymentModalHTML);
        }

        const checkoutBtn = document.getElementById('checkout-btn');
        const paymentModal = document.getElementById('payment-modal');
        const closePaymentModal = document.getElementById('close-payment-modal');
        const step1 = document.getElementById('payment-step-1');
        const step2 = document.getElementById('payment-step-2');
        const step3 = document.getElementById('payment-step-3');

        let currentOrderSubtotal = 0;
        let currentOrderTotal = 0;
        let selectedPaymentMode = 'items'; // 'items' or 'full'
        let isCOD = false;

        function showStep(stepNode) {
            step1.style.display = 'none';
            step2.style.display = 'none';
            step3.style.display = 'none';
            stepNode.style.display = 'block';
        }

        window.buildWhatsAppMessage = function (orderData) {
            const {
                isCOD,
                cart,
                subtotalAmount,
                deliveryCharge,
                deliveryStatus,
                isDelivery,
                appliedCoupon,
                discountAmount,
                selectedPaymentMode,
                name,
                phone,
                address,
                restaurantNote
            } = orderData;

            const isTakeaway = (orderData.orderType === 'takeaway') || (isDelivery === false);

            let itemsList = '';
            let finalCart = [...cart];

            if (appliedCoupon && appliedCoupon.type === 'PEPSI') {
                finalCart.push({
                    name: "Pepsi",
                    quantity: 1,
                    price: 20,
                    isFree: true
                });
            }

            const waOfferState = typeof window.getFestiveOfferState === 'function' ? window.getFestiveOfferState(subtotalAmount) : null;
            if (waOfferState && waOfferState.isActive && waOfferState.unlockedTier && !finalCart.some(i => i.isFreeGift)) {
                finalCart.push({
                    name: `🎁 FREE ${waOfferState.unlockedTier.giftName} (${waOfferState.title} ≥₹${waOfferState.unlockedTier.minAmount})`,
                    quantity: 1,
                    price: 0,
                    isFree: true,
                    isFreeGift: true
                });
            }

            finalCart.forEach(item => {
                if (item.isFree) {
                    itemsList += `• ${item.name} ×${item.quantity} — FREE 🎁\n`;
                } else {
                    const itemTotal = Number(item.price) * (Number(item.quantity) || 1);
                    itemsList += `• ${item.name} ×${item.quantity || 1} — ₹${itemTotal}\n`;
                }
                if (item.isCombo && item.note) {
                    itemsList += `  └ ${item.note}\n`;
                }
            });
            itemsList = itemsList.trimEnd();

            let deliveryText = '';
            let finalTotal = subtotalAmount;

            if (!isDelivery) {
                deliveryText = 'Pickup (Takeaway)';
            } else if (deliveryStatus === 'AVAILABLE') {
                const currentRate = window.adminDeliveryRate || 30;
                const distanceVal = Math.round(deliveryCharge / currentRate);
                deliveryText = `₹${deliveryCharge} (${distanceVal} km)`;
                finalTotal += deliveryCharge;
            } else {
                deliveryText = 'Not calculated';
            }

            if (appliedCoupon) {
                finalTotal -= discountAmount;
                if (finalTotal < 0) finalTotal = 0;
            }

            let paidAmount = 0;
            let deliveryDue = 0;
            let deliveryNoteStr = '';

            if (isCOD) {
                paidAmount = 0;
                deliveryDue = finalTotal;
                deliveryNoteStr = `💵 Payment Mode: Cash on Delivery\nTotal Payable: ₹${finalTotal}`;
            } else if (selectedPaymentMode === 'items') {
                const discountVal = appliedCoupon ? discountAmount : 0;
                paidAmount = Math.max(0, subtotalAmount - discountVal);
                if (isDelivery && deliveryStatus === 'AVAILABLE') {
                    deliveryDue = deliveryCharge;
                    if (appliedCoupon && discountAmount > subtotalAmount) {
                        deliveryDue = Math.max(0, deliveryCharge - (discountAmount - subtotalAmount));
                    }
                }
            } else {
                paidAmount = finalTotal;
                deliveryDue = 0;
            }

            if (!isCOD) {
                if (deliveryDue > 0 && isDelivery && deliveryStatus === 'AVAILABLE') {
                    deliveryNoteStr = `\n🚚 Delivery charge (₹${deliveryDue}) will be paid at the time of delivery.`;
                } else if (isDelivery && deliveryStatus !== 'AVAILABLE') {
                    deliveryNoteStr = '\n🚚 Delivery charge will be informed by the delivery partner at the time of delivery.';
                } else if (!isDelivery || (deliveryDue === 0 && selectedPaymentMode === 'full')) {
                    deliveryNoteStr = '';
                }
            }

            let msg = '';

            if (!isCOD) {
                msg += `⚠️ IMPORTANT: Please attach your payment screenshot before sending this message.\n\n`;
            }

            const locLabel = isTakeaway
                ? '🛍️ TAKEAWAY ORDER (Self Pickup)\n📍 Littiwale Cloud Kitchen, Ward No. 7, Punjabi Para, Barbil\n'
                : '🛵 HOME DELIVERY ORDER\n';
            msg += `👋 Hello Littiwale!\n${locLabel}\n`;
            msg += `🛒 Order Details:\n`;
            msg += `${itemsList}\n\n`;
            msg += `-----------------------\n\n`;
            msg += `💰 Bill Summary:\n`;
            msg += `• Subtotal: ₹${subtotalAmount}\n`;
            if (appliedCoupon && (discountAmount > 0 || appliedCoupon.type === 'PEPSI')) {
                msg += `• Discount (${appliedCoupon.code}): -₹${discountAmount}\n`;
            }
            msg += `• Delivery: ${deliveryText}\n`;
            msg += `• Total Payable: ₹${finalTotal}\n\n`;
            msg += `-----------------------\n\n`;
            msg += `💳 Payment Mode:\n`;
            if (isCOD) {
                msg += `• Mode: Cash on Delivery (COD)\n`;
                msg += `• Amount to Pay: ₹${finalTotal}\n`;
            } else {
                msg += `• Mode: Prepaid Online (UPI)\n`;
                msg += `• Amount Paid: ₹${paidAmount}\n`;
                if (deliveryDue > 0) {
                    msg += `• Delivery Due: ₹${deliveryDue} (To be paid on delivery)\n`;
                }
            }

            if (deliveryNoteStr) {
                msg += `${deliveryNoteStr}\n`;
            }

            msg += `\n-----------------------\n\n`;
            msg += `📍 Customer Details:\n`;
            msg += `• Name: ${name}\n`;
            msg += `• Phone: +91 ${phone}\n`;

            if (!isDelivery) {
                msg += `• Order Type: 🛍️ Takeaway (Self Pickup)\n`;
                msg += `• Pickup Point: Littiwale Cloud Kitchen, Ward No. 7, Punjabi Para, Barbil, Odisha 758035\n`;
                msg += `• 🗺️ Google Maps Directions: https://maps.google.com/maps?q=22.1152751,85.3871145\n\n`;
            } else {
                msg += `• Order Type: 🚚 Home Delivery\n`;
                msg += `• Address: ${address}\n`;
                if (window.gpsLink) {
                    msg += `• Google Maps GPS: ${window.gpsLink}\n\n`;
                } else {
                    msg += `\n`;
                }
            }
            msg += `-----------------------`;

            const siteUrl = (window.location.origin && !window.location.origin.includes('null')) ? window.location.origin : 'https://littiwale.co.in';
            msg += `\n🌐 Order Placed via: ${siteUrl}`;

            if (!isCOD) {
                msg += `\n\n📸 Payment screenshot attached above for instant confirmation.`;
            }

            if (restaurantNote) {
                msg += `\n\n📝 Cooking Note: ${restaurantNote}`;
            }

            return msg;
        };

        async function saveOrderToDatabase(orderData) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 20000);
                const res = await fetch(`${ADMIN_API_BASE_URL}/orders`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(orderData),
                    signal: controller.signal
                });
                clearTimeout(timeoutId);
                if (!res.ok) {
                    const errData = await res.json().catch(() => ({}));
                    throw new Error(errData.error || errData.message || `HTTP ${res.status}`);
                }
                const savedDoc = await res.json();
                return { success: true, data: savedDoc };
            } catch (err) {
                console.error("Order save error:", err);
                const msg = err && err.name === 'AbortError'
                    ? 'Request timed out. Please check your internet connection and try again.'
                    : (err?.message || 'Network request failed');
                return { success: false, error: msg };
            }
        }

        let pendingUpiDraft = null;

        function getCartFingerprint() {
            const itemsKey = (cart || []).map(i => `${i.id || i.name}:${i.quantity}:${i.price}`).sort().join('|');
            const orderTypeEl = document.getElementById('checkout-type-delivery');
            const modeKey = orderTypeEl ? (orderTypeEl.checked ? 'delivery' : 'takeaway') : 'delivery';
            const couponKey = appliedCoupon ? (appliedCoupon.code || appliedCoupon) : '';
            return `${itemsKey}__${modeKey}__${couponKey}`;
        }

        function collectCheckoutOrderContext(overrideOrderId = null) {
            const getVal = (id1, id2) => {
                const el1 = document.getElementById(id1);
                const el2 = document.getElementById(id2);
                if (el1 && el1.value.trim()) return el1.value.trim();
                if (el2 && el2.value.trim()) return el2.value.trim();
                return '';
            };

            const name = getVal('checkout-name', 'cust-name');
            const phone = getVal('checkout-phone', 'cust-phone');
            const isSameWhatsApp = document.getElementById('same-whatsapp-chk') ? document.getElementById('same-whatsapp-chk').checked : true;
            const customWhatsApp = document.getElementById('checkout-whatsapp') ? document.getElementById('checkout-whatsapp').value.trim() : '';
            const whatsappPhone = isSameWhatsApp ? phone : (customWhatsApp || phone);

            const orderTypeDel1 = document.getElementById('checkout-type-delivery');
            const orderTypeDel2 = document.getElementById('order-type-delivery');
            let isDelivery = true;
            if (orderTypeDel1 && orderTypeDel1.checked !== undefined) {
                isDelivery = orderTypeDel1.checked;
            } else if (orderTypeDel2 && orderTypeDel2.checked !== undefined) {
                isDelivery = orderTypeDel2.checked;
            }

            const address = isDelivery ? getVal('checkout-address', 'cust-address') : 'Self Pickup (Takeaway)';
            const landmark = isDelivery ? (document.getElementById('checkout-landmark')?.value || '').trim() : '';

            let subtotalAmount = 0;
            cart.forEach(item => {
                subtotalAmount += (Number(item.price) || 0) * (Number(item.quantity) || 0);
            });

            const currentDelCharge = (isDelivery && deliveryStatus === 'AVAILABLE') ? (deliveryCharge || 0) : 0;
            const currentDiscount = (appliedCoupon && typeof discountAmount !== 'undefined') ? discountAmount : 0;
            const computedFinalTotal = Math.max(0, subtotalAmount + currentDelCharge - currentDiscount);
            const activeStoreLoc = sessionStorage.getItem('littiWaleLocation') || 'cloud';
            const ctxOfferState = (activeStoreLoc !== 'outlet' && typeof window.getFestiveOfferState === 'function')
                ? window.getFestiveOfferState(subtotalAmount)
                : null;
            const ctxOrderItems = cart.map(item => ({
                id: item.id || item._id || '',
                name: item.name,
                selectedOption: item.selectedOption || '',
                price: Number(item.price) || 0,
                quantity: Number(item.quantity) || 1,
                subtotal: (Number(item.price) || 0) * (Number(item.quantity) || 1)
            }));
            if (ctxOfferState && ctxOfferState.isActive && ctxOfferState.unlockedTier) {
                const ug = ctxOfferState.unlockedTier;
                ctxOrderItems.push({
                    id: `festive-gift-${ug.minAmount}`,
                    name: `🎁 FREE ${ug.giftName} (${ctxOfferState.title})`,
                    giftName: ug.giftName,
                    selectedOption: `Unlocked on order ≥ ₹${ug.minAmount}`,
                    price: 0,
                    quantity: 1,
                    subtotal: 0,
                    image: resolveAssetUrl(ug.image || ''),
                    isFree: true,
                    isFreeGift: true,
                    offerLabel: ctxOfferState.title,
                    offerMinAmount: ug.minAmount
                });
            }

            const storedProfile = (() => {
                try { return JSON.parse(localStorage.getItem('littiwale_customer_profile') || '{}'); } catch (e) { return {}; }
            })();
            const custEmail = (document.getElementById('checkout-email')?.value || document.getElementById('cust-email')?.value || storedProfile.email || '').trim();
            const cleanCustPhone = String(phone || '').replace(/\D/g, '').slice(-10);
            const trackingId = overrideOrderId || ('LW-' + Math.floor(100000 + Math.random() * 900000));

            const orderPayload = {
                orderId: trackingId,
                _id: trackingId,
                customerName: name,
                customerPhone: phone,
                customerEmail: custEmail,
                whatsappPhone: whatsappPhone,
                deliveryAddress: address,
                landmark: landmark,
                gpsLink: window.gpsLink || '',
                store: activeStoreLoc,
                deliveryLocation: activeStoreLoc,
                orderType: isDelivery ? 'delivery' : 'takeaway',
                items: ctxOrderItems,
                subtotal: subtotalAmount,
                discount: currentDiscount,
                couponCode: appliedCoupon ? (appliedCoupon.code || appliedCoupon) : '',
                deliveryCharge: currentDelCharge,
                finalTotal: computedFinalTotal,
                paymentMethod: isCOD ? 'COD' : 'UPI',
                paymentMode: selectedPaymentMode || 'full',
                notes: ((document.getElementById('checkout-notes')?.value || restaurantNote || '')).trim(),
                orderSource: 'website',
                status: 'pending',
                createdAt: new Date().toISOString()
            };

            const message = window.buildWhatsAppMessage({
                isCOD,
                cart,
                subtotalAmount,
                deliveryCharge: typeof deliveryCharge !== 'undefined' ? deliveryCharge : 0,
                deliveryStatus: typeof deliveryStatus !== 'undefined' ? deliveryStatus : 'UNAVAILABLE',
                isDelivery,
                appliedCoupon: typeof appliedCoupon !== 'undefined' ? appliedCoupon : null,
                discountAmount: typeof discountAmount !== 'undefined' ? discountAmount : 0,
                selectedPaymentMode,
                name,
                phone: cleanCustPhone || phone,
                address,
                restaurantNote
            });

            const phoneTarget = '916370680744';
            const whatsappUrl = window.buildWhatsAppUrl(phoneTarget, message);

            return {
                name, phone, cleanCustPhone, whatsappPhone, custEmail,
                isDelivery, address, landmark,
                subtotalAmount, currentDelCharge, currentDiscount, computedFinalTotal,
                trackingId, orderPayload, whatsappUrl
            };
        }

        function persistCustomerAndActiveOrder(createdOrder, ctx) {
            const existingProfile = (() => { try { return JSON.parse(localStorage.getItem('littiwale_customer_profile') || '{}'); } catch (e) { return {}; } })();
            const serverCust = createdOrder && createdOrder.customer ? createdOrder.customer : {};
            const finalPhone = serverCust.phone || ctx.cleanCustPhone || '';
            const finalAddress = (ctx.isDelivery && ctx.address && !ctx.address.toLowerCase().includes('self pickup'))
                ? ctx.address
                : ((existingProfile.address && !existingProfile.address.toLowerCase().includes('self pickup')) ? existingProfile.address : '');
            const mergedProfile = {
                id: serverCust.id || existingProfile.id || undefined,
                name: serverCust.name || ctx.name || existingProfile.name || 'Customer',
                phone: finalPhone,
                email: serverCust.email || ctx.custEmail || existingProfile.email || '',
                whatsapp: ctx.whatsappPhone || finalPhone,
                address: finalAddress,
                landmark: (ctx.isDelivery ? ctx.landmark : existingProfile.landmark) || '',
                addresses: Array.isArray(serverCust.addresses) ? serverCust.addresses : (Array.isArray(existingProfile.addresses) ? existingProfile.addresses : [])
            };
            if (finalPhone || mergedProfile.email) {
                if (finalPhone) localStorage.setItem('littiwale_customer_phone', finalPhone);
                localStorage.setItem('littiwale_customer_profile', JSON.stringify(mergedProfile));
                localStorage.setItem('littiwale_customer_user', JSON.stringify(mergedProfile));
                if (createdOrder && createdOrder.token) {
                    localStorage.setItem('littiwale_customer_token', createdOrder.token);
                }
                localStorage.removeItem('littiwale_is_guest');
                if (typeof updateNavAuthButton === 'function') updateNavAuthButton();
            }

            const confirmedOrderId = (createdOrder && (createdOrder.orderId || createdOrder._id || createdOrder.id)) || ctx.trackingId;
            localStorage.setItem('littiWaleActiveOrder', JSON.stringify({
                _id: confirmedOrderId,
                id: confirmedOrderId,
                orderId: confirmedOrderId,
                shortId: String(confirmedOrderId).slice(-6).toUpperCase(),
                status: 'pending',
                customerName: ctx.name,
                customerPhone: ctx.cleanCustPhone,
                customerEmail: ctx.custEmail || '',
                deliveryAddress: ctx.address,
                items: cart.map(i => ({ name: i.name, quantity: i.quantity, price: i.price, subtotal: i.price * i.quantity })),
                subtotal: ctx.subtotalAmount,
                discount: ctx.currentDiscount,
                deliveryCharge: ctx.currentDelCharge,
                finalTotal: ctx.computedFinalTotal,
                paymentMethod: ctx.orderPayload.paymentMethod,
                orderType: ctx.isDelivery ? 'delivery' : 'takeaway',
                createdAt: new Date().toISOString()
            }));
            try {
                localStorage.setItem('lw_last_whatsapp_url', ctx.whatsappUrl);
                localStorage.setItem('lw_last_whatsapp_order_id', confirmedOrderId);
            } catch (e) { }
            if (typeof window.initOrderTracker === 'function') {
                window.initOrderTracker();
            }
            return confirmedOrderId;
        }

        function finalizeAndRedirectOrder(confirmedOrderId, whatsappUrl, launchWhatsApp = true) {
            try {
                localStorage.removeItem('paymentInitiated');
                localStorage.removeItem('lw_pending_upi_order');
            } catch (e) { }
            pendingUpiDraft = null;

            cart = [];
            restaurantNote = '';
            if (typeof updateNoteUI === 'function') updateNoteUI();
            saveCart();
            updateCartUI();

            paymentModal.classList.remove('show');
            cartDrawer.classList.remove('open');
            document.body.style.overflow = '';

            const trackUrl = confirmedOrderId ? `track.html?id=${encodeURIComponent(confirmedOrderId)}` : 'track.html';
            if (launchWhatsApp && whatsappUrl) {
                window.open(whatsappUrl, '_blank');
            }
            setTimeout(() => {
                window.location.href = trackUrl;
            }, launchWhatsApp ? 500 : 100);
        }

        function updateUpiStep3Badge(state, orderId = '', errMsg = '') {
            const badge = document.getElementById('upi-order-status-badge');
            if (!badge) return;
            if (state === 'saving') {
                badge.style.background = 'rgba(245,158,11,0.15)';
                badge.style.color = '#fbbf24';
                badge.style.borderColor = 'rgba(245,158,11,0.35)';
                badge.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Registering your order...';
            } else if (state === 'saved') {
                const shortId = String(orderId).slice(-6).toUpperCase();
                badge.style.background = 'rgba(34,197,94,0.15)';
                badge.style.color = '#4ade80';
                badge.style.borderColor = 'rgba(34,197,94,0.35)';
                badge.innerHTML = `✅ Order #${shortId} Saved • Complete UPI Payment`;
            } else {
                badge.style.background = 'rgba(239,68,68,0.15)';
                badge.style.color = '#f87171';
                badge.style.borderColor = 'rgba(239,68,68,0.35)';
                badge.innerHTML = `⚠️ ${errMsg || 'Could not pre-save order — tap I have paid to retry'}`;
            }
        }

        function updateUpiDeepLink(amountToPay, orderId) {
            const upiBtn = document.getElementById('btn-open-upi-app');
            if (!upiBtn) return;
            const amt = Math.max(0, Number(amountToPay) || 0).toFixed(2);
            const note = encodeURIComponent(`Littiwale Order ${orderId || ''}`.trim());
            upiBtn.href = `upi://pay?pa=manjukarmakar3-2@okaxis&pn=${encodeURIComponent('Littiwale')}&am=${amt}&cu=INR&tn=${note}`;
        }

        async function ensurePendingUpiOrderSaved(amountToPay) {
            isCOD = false;
            const existingSavedId = pendingUpiDraft?.orderId || (() => {
                try {
                    const raw = localStorage.getItem('lw_pending_upi_order');
                    if (!raw) return null;
                    const parsed = JSON.parse(raw);
                    return (parsed && parsed.cartFingerprint === getCartFingerprint()) ? parsed.orderId : null;
                } catch (e) { return null; }
            })();

            const ctx = collectCheckoutOrderContext(existingSavedId);
            if (ctx.isDelivery && !ctx.address) {
                updateUpiStep3Badge('error', '', 'Delivery address is required');
                return { success: false, error: 'Delivery address is required' };
            }

            if (existingSavedId) {
                ctx.orderPayload.updatePendingOrder = true;
            }

            updateUpiStep3Badge('saving');
            updateUpiDeepLink(amountToPay, ctx.trackingId);

            const draftEntry = {
                orderId: ctx.trackingId,
                ctx,
                amountToPay,
                isSaved: false,
                createdOrder: null,
                savePromise: null
            };
            pendingUpiDraft = draftEntry;

            const savePromise = (async () => {
                const saveResult = await saveOrderToDatabase(ctx.orderPayload);
                if (saveResult && saveResult.success) {
                    const createdOrder = saveResult.data;
                    const confirmedOrderId = persistCustomerAndActiveOrder(createdOrder, ctx);
                    draftEntry.orderId = confirmedOrderId;
                    draftEntry.createdOrder = createdOrder;
                    draftEntry.isSaved = true;
                    try {
                        localStorage.setItem('lw_pending_upi_order', JSON.stringify({
                            orderId: confirmedOrderId,
                            amountToPay,
                            paymentMode: selectedPaymentMode,
                            whatsappUrl: ctx.whatsappUrl,
                            cartFingerprint: getCartFingerprint(),
                            createdAt: new Date().toISOString()
                        }));
                    } catch (e) { }
                    updateUpiStep3Badge('saved', confirmedOrderId);
                    updateUpiDeepLink(amountToPay, confirmedOrderId);
                    window.renderPendingUpiResumeBanner = renderPendingUpiResumeBanner;
                    renderPendingUpiResumeBanner();
                    return { success: true, orderId: confirmedOrderId, ctx };
                } else {
                    const errMsg = saveResult?.error || 'Could not save order';
                    updateUpiStep3Badge('error', '', errMsg);
                    return { success: false, error: errMsg };
                }
            })();

            draftEntry.savePromise = savePromise;
            return savePromise;
        }

        function enterUpiStep3(amountToPay) {
            isCOD = false;
            document.getElementById('final-pay-amount').textContent = amountToPay;
            showStep(step3);
            ensurePendingUpiOrderSaved(amountToPay);
        }

        function renderPendingUpiResumeBanner() {
            const checkoutSection = document.getElementById('checkout-section');
            if (!checkoutSection) return;
            document.getElementById('lw-pending-upi-banner')?.remove();
            if (!cart || cart.length === 0) return;

            let savedPending = null;
            try {
                const raw = localStorage.getItem('lw_pending_upi_order');
                if (raw) savedPending = JSON.parse(raw);
            } catch (e) { }
            if (!savedPending || !savedPending.orderId || savedPending.cartFingerprint !== getCartFingerprint()) return;

            const shortId = String(savedPending.orderId).slice(-6).toUpperCase();
            const bannerHtml = `
                <div id="lw-pending-upi-banner" style="background:rgba(34,197,94,0.12); border:1.5px solid rgba(34,197,94,0.45); border-radius:14px; padding:14px 16px; margin-bottom:20px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px;">
                    <div>
                        <div style="font-weight:800; color:#4ade80; font-size:0.95rem;">✅ Order #${shortId} Already Created (₹${savedPending.amountToPay})</div>
                        <div style="font-size:0.82rem; color:#cbd5e1; margin-top:2px;">Already paid via UPI? Send your payment screenshot on WhatsApp or view live order status.</div>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" id="btn-resume-upi-whatsapp" class="btn btn-whatsapp" style="padding:8px 14px; font-size:0.85rem; border-radius:8px; font-weight:700;">
                            <i class="fab fa-whatsapp"></i> Paid — Send Screenshot
                        </button>
                        <button type="button" id="btn-resume-upi-track" class="btn btn-primary" style="padding:8px 14px; font-size:0.85rem; border-radius:8px; font-weight:700; color:#000;">
                            Track Order
                        </button>
                    </div>
                </div>
            `;
            const grid = checkoutSection.querySelector('.checkout-grid');
            if (grid) {
                grid.insertAdjacentHTML('beforebegin', bannerHtml);
            }

            document.getElementById('btn-resume-upi-whatsapp')?.addEventListener('click', () => {
                finalizeAndRedirectOrder(savedPending.orderId, savedPending.whatsappUrl, true);
            });
            document.getElementById('btn-resume-upi-track')?.addEventListener('click', () => {
                finalizeAndRedirectOrder(savedPending.orderId, null, false);
            });
        }
        window.renderPendingUpiResumeBanner = renderPendingUpiResumeBanner;
        renderPendingUpiResumeBanner();

        async function sendWhatsAppMessage() {
            // Duplicate submission lock
            if (window.isSubmittingOrder) return;
            window.isSubmittingOrder = true;

            const submitBtns = [
                document.getElementById('btn-cod'),
                document.getElementById('btn-i-have-paid'),
                document.getElementById('checkout-place-order-btn')
            ].filter(Boolean);

            const origBtnTexts = submitBtns.map(b => b.innerHTML);
            submitBtns.forEach(b => {
                b.disabled = true;
                b.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving Order...';
            });

            const existingId = isCOD && pendingUpiDraft?.orderId ? pendingUpiDraft.orderId : null;
            const ctx = collectCheckoutOrderContext(existingId);
            if (existingId) {
                ctx.orderPayload.updatePendingOrder = true;
            }

            if (ctx.isDelivery && !ctx.address) {
                window.showAlert('Please provide your delivery address before placing the order.', { title: 'Address Required', icon: '📍', type: 'warning' });
                window.isSubmittingOrder = false;
                submitBtns.forEach((b, i) => {
                    b.disabled = false;
                    b.innerHTML = origBtnTexts[i];
                });
                return;
            }

            // ⚡ Save order to database FIRST (also atomically creates/links customer account + PIN + JWT token)
            let createdOrder = null;
            try {
                const saveResult = await saveOrderToDatabase(ctx.orderPayload);
                if (saveResult && saveResult.success) {
                    createdOrder = saveResult.data;
                } else {
                    throw new Error(saveResult?.error || 'Could not save order');
                }
            } catch (err) {
                console.warn('Order save note:', err);
                window.isSubmittingOrder = false;
                submitBtns.forEach((b, i) => {
                    b.disabled = false;
                    b.innerHTML = origBtnTexts[i];
                });
                window.showAlert(err?.message || 'Order could not be saved. Please try again.', { title: 'Order Not Placed', icon: '⚠️', type: 'error' });
                return;
            }

            const confirmedOrderId = persistCustomerAndActiveOrder(createdOrder, ctx);

            // Restore button state
            window.isSubmittingOrder = false;
            submitBtns.forEach((b, i) => {
                b.disabled = false;
                b.innerHTML = origBtnTexts[i];
            });

            finalizeAndRedirectOrder(confirmedOrderId, ctx.whatsappUrl, true);
        }

        function executeCheckout(nameId, phoneId, addressId, orderTypeDeliveryId) {
            if (cart.length === 0) return;
            const name = document.getElementById(nameId)?.value.trim();
            const phoneInput = document.getElementById(phoneId);
            const phone = phoneInput?.value.trim();
            const address = document.getElementById(addressId)?.value.trim();

            const orderTypeDelivery = document.getElementById(orderTypeDeliveryId);
            const isDelivery = orderTypeDelivery ? orderTypeDelivery.checked : true;

            if (!name || !phone) {
                window.showAlert('Please fill in your Name and Phone Number to continue.', { title: 'Missing Details', icon: '📝', type: 'warning' });
                return;
            }
            if (isDelivery && !address) {
                window.showAlert('Please provide your delivery address.', { title: 'Address Required', icon: '📍', type: 'warning' });
                return;
            }

            const phoneDigits = String(phone || '').replace(/\D/g, '');
            const isValidPhone = phoneDigits.length === 10 || (phoneDigits.length === 12 && phoneDigits.startsWith('91')) || (phoneDigits.length === 11 && phoneDigits.startsWith('0'));
            if (!isValidPhone) {
                window.showAlert('Please enter a valid 10-digit Indian phone number.', { title: 'Invalid Phone', icon: '📱', type: 'error' });
                if (phoneInput) {
                    phoneInput.style.borderColor = 'red';
                    phoneInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    phoneInput.focus();
                }
                return;
            } else if (phoneInput) {
                phoneInput.style.borderColor = '';
            }

            const sameWaChk = document.getElementById('same-whatsapp-chk');
            const waInput = document.getElementById('checkout-whatsapp');
            if (sameWaChk && !sameWaChk.checked && waInput && waInput.value.trim()) {
                const waDigits = waInput.value.replace(/\D/g, '');
                const isValidWa = waDigits.length === 10 || (waDigits.length === 12 && waDigits.startsWith('91')) || (waDigits.length === 11 && waDigits.startsWith('0'));
                if (!isValidWa) {
                    window.showAlert('Please enter a valid 10-digit WhatsApp number.', { title: 'Invalid WhatsApp', icon: '💬', type: 'warning' });
                    waInput.style.borderColor = 'red';
                    waInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    waInput.focus();
                    return;
                }
                waInput.style.borderColor = '';
            }

            currentOrderSubtotal = 0;
            cart.forEach(item => {
                const priceNum = Number(item.price) || 0;
                const qtyNum = Number(item.quantity) || 0;
                currentOrderSubtotal += (priceNum * qtyNum);
            });

            currentOrderTotal = currentOrderSubtotal;
            if (isDelivery && deliveryStatus === 'AVAILABLE') {
                currentOrderTotal += deliveryCharge;
            }

            if (appliedCoupon) {
                currentOrderTotal -= discountAmount;
                if (currentOrderTotal < 0) currentOrderTotal = 0;
            }

            if (nameId === 'checkout-name') {
                const notesInput = document.getElementById('checkout-notes');
                if (notesInput && notesInput.value.trim() !== '') {
                    restaurantNote = notesInput.value.trim();
                }
            }

            showUpsellModal();
        }

        const cartDrawerCheckoutBtn = document.getElementById('checkout-btn');
        if (cartDrawerCheckoutBtn) {
            cartDrawerCheckoutBtn.addEventListener('click', () => {
                // Block checkout when restaurant is closed and show closed modal + countdown timer
                if (window.isRestaurantCurrentlyOpen === false) {
                    if (typeof window.showRestaurantClosedModal === 'function') {
                        window.showRestaurantClosedModal();
                    } else {
                        document.getElementById('restaurant-closed-overlay')?.classList.add('show');
                    }
                    return;
                }
                const deliveryRadio = document.getElementById('order-type-delivery');
                if (deliveryRadio) {
                    localStorage.setItem('littiWaleOrderType', deliveryRadio.checked ? 'delivery' : 'takeaway');
                }

                // Proceed directly to checkout without blocking guests with an auth popup
                document.body.style.overflow = '';
                window.location.href = 'checkout.html';
            });
        }

        // Global Checkout Auth Choice Modal (1-Click Google, Login, Guest)
        window.openCheckoutAuthModal = function () {
            let modal = document.getElementById('checkout-auth-modal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'checkout-auth-modal';
                modal.style.cssText = `
                    position: fixed; inset: 0; background: rgba(0,0,0,0.8);
                    backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
                    z-index: 999999; display: flex; align-items: center; justify-content: center;
                    padding: 20px; box-sizing: border-box; opacity: 0; visibility: hidden;
                    transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
                `;
                modal.innerHTML = `
                    <div style="background: #121214; border: 1.5px solid rgba(249, 115, 22, 0.4); border-radius: 20px; width: 100%; max-width: 420px; padding: 28px 24px; box-shadow: 0 25px 60px rgba(0,0,0,0.8); text-align: center; position: relative;">
                        <button type="button" onclick="window.closeCheckoutAuthModal()" style="position:absolute; top:16px; right:16px; background:rgba(255,255,255,0.08); border:none; color:#cbd5e1; width:32px; height:32px; border-radius:50%; font-size:16px; cursor:pointer; display:flex; align-items:center; justify-content:center;">✕</button>
                        
                        <div style="width: 56px; height: 56px; margin: 0 auto 16px; border-radius: 16px; background: rgba(249, 115, 22, 0.15); display: flex; align-items: center; justify-content: center; font-size: 26px; border: 1px solid rgba(249, 115, 22, 0.3);">
                            🍲
                        </div>
                        
                        <h3 style="font-size: 20px; font-weight: 800; color: #fff; margin: 0 0 6px; font-family: var(--font-heading, 'Poppins', sans-serif);">Ready for Checkout!</h3>
                        <p style="font-size: 13px; color: #94a3b8; margin: 0 0 22px; line-height: 1.5;">Choose how you want to complete your order:</p>
                        
                        <!-- 1. Google 1-Click Button -->
                        <button type="button" onclick="window.handleGoogleLoginFromModal()" style="width:100%; background:#ffffff; color:#1f2937; border:none; padding:13px 18px; border-radius:12px; font-weight:700; font-size:14px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:10px; margin-bottom:12px; box-shadow:0 4px 15px rgba(0,0,0,0.25); transition:transform 0.2s ease;">
                            <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/></svg>
                            <span>1-Click Continue with Google</span>
                        </button>
                        
                        <!-- 2. Email / Phone Login Button -->
                        <button type="button" onclick="window.location.href='/login.html?redirect=checkout.html'" style="width:100%; background:rgba(255,255,255,0.06); color:#fff; border:1px solid rgba(255,255,255,0.15); padding:12px 18px; border-radius:12px; font-weight:700; font-size:13.5px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; margin-bottom:14px; transition:all 0.2s ease;">
                            <span>📱 Login / Sign Up with Mobile or Email</span>
                        </button>
                        
                        <div style="display:flex; align-items:center; gap:10px; margin-bottom:14px;">
                            <div style="flex:1; height:1px; background:rgba(255,255,255,0.1);"></div>
                            <span style="font-size:11px; color:#64748b; font-weight:700; text-transform:uppercase; letter-spacing:0.8px;">OR</span>
                            <div style="flex:1; height:1px; background:rgba(255,255,255,0.1);"></div>
                        </div>
                        
                        <!-- 3. Continue as Guest Button -->
                        <button type="button" onclick="window.proceedAsGuestToCheckout()" style="width:100%; background:linear-gradient(135deg, #f97316, #ea580c); color:#fff; border:none; padding:13px 18px; border-radius:12px; font-weight:800; font-size:14px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 6px 20px rgba(249, 115, 22, 0.4); transition:all 0.2s ease;">
                            <span>⚡ Continue as Guest (Fast Checkout)</span>
                        </button>
                    </div>
                `;
                document.body.appendChild(modal);
            }
            modal.style.opacity = '1';
            modal.style.visibility = 'visible';
        };

        window.closeCheckoutAuthModal = function () {
            const modal = document.getElementById('checkout-auth-modal');
            if (modal) {
                modal.style.opacity = '0';
                modal.style.visibility = 'hidden';
            }
        };

        window.handleGoogleLoginFromModal = function () {
            const returnUrl = window.location.origin + '/login.html?redirect=' + encodeURIComponent('/checkout.html');
            window.location.href = `https://ragoftflejyetarhdogh.supabase.co/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(returnUrl)}`;
        };

        window.proceedAsGuestToCheckout = function () {
            localStorage.setItem('littiwale_is_guest', 'true');
            window.closeCheckoutAuthModal();
            window.location.href = 'checkout.html';
        };

        const pageCheckoutBtn = document.getElementById('checkout-place-order-btn');
        if (pageCheckoutBtn) {
            pageCheckoutBtn.addEventListener('click', (e) => {
                e.preventDefault();

                if (window.isRestaurantCurrentlyOpen === false) {
                    if (typeof window.showRestaurantClosedModal === 'function') {
                        window.showRestaurantClosedModal();
                    } else {
                        document.getElementById('restaurant-closed-overlay')?.classList.add('show');
                    }
                    return;
                }

                if (!cart || cart.length === 0) {
                    window.showAlert('Your cart is empty. Please add items from the menu before placing an order.', { title: 'Empty Cart', icon: '🛒', type: 'warning' });
                    return;
                }

                const nameInput = document.getElementById('checkout-name');
                const phoneInputEl = document.getElementById('checkout-phone');
                const addrInput = document.getElementById('checkout-address');
                const name = nameInput?.value.trim();
                const phone = phoneInputEl?.value.trim();
                const address = addrInput?.value.trim();
                const isDelivery = document.getElementById('checkout-type-delivery')?.checked;

                if (!name) {
                    window.showAlert('Please enter your Name to continue.', { title: 'Name Required', icon: '📝', type: 'warning' });
                    nameInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    nameInput?.focus();
                    return;
                }
                if (!phone) {
                    window.showAlert('Please enter your 10-digit Phone Number to continue.', { title: 'Phone Required', icon: '📱', type: 'warning' });
                    phoneInputEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    phoneInputEl?.focus();
                    return;
                }
                if (isDelivery && !address) {
                    window.showAlert('Please provide your delivery address.', { title: 'Address Required', icon: '📍', type: 'warning' });
                    addrInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    addrInput?.focus();
                    return;
                }

                executeCheckout('checkout-name', 'checkout-phone', 'checkout-address', 'checkout-type-delivery');
            });
        }

        const mobileCheckoutBtn = document.getElementById('checkout-mobile-place-order-btn');
        if (mobileCheckoutBtn && pageCheckoutBtn) {
            mobileCheckoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                pageCheckoutBtn.click();
            });
        }

        const btnGps = document.getElementById('btn-gps');
        if (btnGps) {
            btnGps.addEventListener('click', () => {
                if ("geolocation" in navigator) {
                    btnGps.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Locating...';
                    deliveryStatus = 'CALCULATING';
                    updateCartUI();

                    const onGeoSuccess = (position) => {
                        const lat = position.coords.latitude;
                        const lng = position.coords.longitude;
                        window.gpsLink = `https://maps.google.com/?q=${lat},${lng}`;
                        btnGps.innerHTML = '<i class="fas fa-check"></i> Location Captured';
                        btnGps.style.background = '#28a745';
                        const dist = calculateDistance(lat, lng, RESTAURANT_LAT, RESTAURANT_LNG);
                        const roundedKm = Math.max(1, Math.round(dist));
                        const currentRate = Number(window.adminDeliveryRate || 30);
                        if (roundedKm > 15) {
                            deliveryStatus = 'UNAVAILABLE';
                            deliveryCharge = 0;
                            if (typeof window.showAlert === 'function') {
                                window.showAlert(`Your location is ${roundedKm} km away. We currently deliver up to 15 km only.`, { title: 'Delivery Unavailable', icon: '🚫', type: 'warning' });
                            }
                        } else {
                            deliveryCharge = roundedKm * currentRate;
                            deliveryStatus = 'AVAILABLE';
                        }
                        updateCartUI();
                    };

                    const onGeoFallback = () => {
                        // Tier 2: Low-accuracy Wi-Fi/Network Location (Ideal for PCs/Desktops without hardware GPS chips)
                        navigator.geolocation.getCurrentPosition(
                            onGeoSuccess,
                            (err) => {
                                console.warn('Geolocation failed:', err);
                                let alertMsg = 'Could not get exact GPS signal. Please type your delivery address in the box above.';
                                if (err && err.code === 1) {
                                    alertMsg = 'Location permission is blocked. Please click the 📍 icon in your browser URL bar at top-right to "Always Allow", or type your address manually.';
                                }
                                window.showAlert(alertMsg, { title: 'Location Notice', icon: '📍', type: 'info' });
                                btnGps.innerHTML = '<i class="fas fa-map-marker-alt"></i> Use Current Location (Optional)';
                                deliveryStatus = 'UNKNOWN';
                                deliveryCharge = 0;
                                updateCartUI();
                            },
                            { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 }
                        );
                    };

                    // Tier 1: Try High Accuracy GPS first
                    navigator.geolocation.getCurrentPosition(
                        onGeoSuccess,
                        onGeoFallback,
                        { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 }
                    );
                } else {
                    window.showAlert('Geolocation is not supported by your browser. Please enter your address manually.', { title: 'Not Supported', icon: '🌍', type: 'info' });
                }
            });
        }


        function showPaymentModalActual() {
            paymentModal.classList.add('show');
            showStep(step1);
        }

        function proceedToPaymentModal() {
            // Recalculate strictly in case upsell modified it
            currentOrderSubtotal = 0;
            cart.forEach(item => {
                const priceNum = Number(item.price) || 0;
                const qtyNum = Number(item.quantity) || 0;
                currentOrderSubtotal += (priceNum * qtyNum);
            });
            const checkoutDeliveryEl = document.getElementById('checkout-type-delivery');
            const drawerDeliveryEl = document.getElementById('order-type-delivery');
            const isDelivery = checkoutDeliveryEl ? checkoutDeliveryEl.checked : (drawerDeliveryEl ? drawerDeliveryEl.checked : true);

            currentOrderTotal = currentOrderSubtotal;
            if (isDelivery && deliveryStatus === 'AVAILABLE') {
                currentOrderTotal += deliveryCharge;
            }

            if (appliedCoupon) {
                currentOrderTotal -= discountAmount;
                if (currentOrderTotal < 0) currentOrderTotal = 0;
            }

            showPaymentModalActual();
        }
        window.proceedToPaymentModal = proceedToPaymentModal;

        let upsellRefreshCount = 0;
        let upsellShownItems = [];

        function renderUpsellItems() {
            const container = document.getElementById('upsell-items-container');
            const btnsContainer = document.getElementById('upsell-buttons-container');
            if (!container || !btnsContainer) return;
            container.innerHTML = '';

            // Filter available items not currently in cart
            const currentCartIds = new Set(cart.map(c => String(c.id || c._id)));
            let suggestionsPool = (menuData || []).filter(item => {
                const itemId = String(item.id || item._id);
                if (currentCartIds.has(itemId)) return false;
                if (item.isAvailable === false || item.inStock === false) return false;
                if (upsellShownItems.includes(itemId)) return false;
                return true;
            });

            // If pool exhausted after multiple refreshes, reset shown tracker
            if (suggestionsPool.length === 0) {
                upsellShownItems = [];
                suggestionsPool = (menuData || []).filter(item => {
                    const itemId = String(item.id || item._id);
                    return !currentCartIds.has(itemId) && item.isAvailable !== false && item.inStock !== false;
                });
            }

            // Prefer appetizing affordable add-ons (sides, drinks, combos, litti)
            let suggestions = suggestionsPool.filter(item => (Number(item.price) || 0) <= 180);
            if (suggestions.length < 3) suggestions = suggestionsPool;

            // Pick up to 3 dishes
            suggestions = suggestions.sort(() => 0.5 - Math.random()).slice(0, 3);

            if (suggestions.length === 0) {
                document.getElementById('upsell-modal')?.classList.remove('show');
                proceedToPaymentModal();
                return;
            }

            suggestions.forEach(item => {
                const itemId = String(item.id || item._id);
                upsellShownItems.push(itemId);
                const priceToUse = Number(item.price) || 0;
                const nameToUse = (item.name || 'Delicious Dish').replace(/'/g, "\\'");
                const isVeg = item.dietaryPreference !== 'non-veg' && item.veg !== 'nonveg';
                const badgeHtml = `<div style="font-size:0.75rem; color:#f59e0b; font-weight:bold; margin-bottom:2px;">${isVeg ? '🟢 Veg Add-on' : '🔴 Special Add-on'}</div>`;

                const html = `
                    <div style="display:flex; justify-content:space-between; align-items:center; background:#1c1c1c; padding:12px 15px; border-radius:12px; border: 1px solid #333; margin-bottom:10px; gap:12px;">
                        <div style="flex:1;">
                            ${badgeHtml}
                            <h4 style="font-size:0.95rem; margin-bottom:2px; font-family:var(--font-heading); color:#ffffff; font-weight:700;">${item.name}</h4>
                            <div style="color:var(--primary-color); font-weight:800; font-size:1rem;">₹${priceToUse}</div>
                        </div>
                        <button class="btn" style="border: 1px solid var(--primary-color); background:rgba(245,158,11,0.15); color:var(--primary-color); padding: 7px 16px; font-size:0.9rem; font-weight:800; border-radius:8px; cursor:pointer;" onclick="const added = addToCart('${itemId}', '${nameToUse}', ${priceToUse}, '${item.image || 'images/logo.png'}'); if(added) { document.getElementById('upsell-modal').classList.remove('show'); proceedToPaymentModal(); }">+ Add</button>
                    </div>
                `;
                container.innerHTML += html;
            });

            btnsContainer.className = 'lw-upsell-footer-sticky';
            btnsContainer.innerHTML = `
                <button id="btn-upsell-refresh" class="btn btn-outline btn-block mb-2 py-2" style="font-size:0.92rem; border-color:var(--primary-color); color:var(--primary-color); font-weight:700; border-radius:10px; cursor:pointer;">Show More Options <i class="fas fa-sync-alt" style="font-size:0.9em; margin-left:5px;"></i></button>
                <button id="btn-continue-order" class="btn btn-primary btn-block py-3" style="font-size:1.05rem; font-weight:800; border-radius:10px; cursor:pointer;">Continue with current order &rarr;</button>
            `;

            document.getElementById('btn-upsell-refresh')?.addEventListener('click', () => {
                upsellRefreshCount++;
                renderUpsellItems();
            });

            document.getElementById('btn-continue-order')?.addEventListener('click', () => {
                document.getElementById('upsell-modal')?.classList.remove('show');
                proceedToPaymentModal();
            });
        }

        function showUpsellModal() {
            let upsellModal = document.getElementById('upsell-modal');

            if (!upsellModal) {
                const upsellHTML = `
                    <div id="upsell-modal" class="payment-modal">
                        <div class="payment-modal-content" style="max-height: 84dvh; display: flex; flex-direction: column; overflow: hidden; padding: 24px 20px 14px;">
                            <span id="close-upsell-modal" class="close-btn" style="position: absolute; right: 15px; top: 15px;">&times;</span>
                            <h3 class="text-center mb-2" style="font-family: var(--font-heading); font-size: 1.35rem; flex-shrink: 0;">You may also like this 😋</h3>
                            
                            <div id="upsell-items-container" style="display: flex; flex-direction: column; gap: 12px; margin-top: 14px; overflow-y: auto; flex: 1; min-height: 0; padding-right: 2px;">
                            </div>
                            
                            <div id="upsell-buttons-container" style="flex-shrink: 0; padding-top: 12px; margin-top: 8px; border-top: 1px solid rgba(255,255,255,0.1);"></div>
                        </div>
                    </div>
                `;
                document.body.insertAdjacentHTML('beforeend', upsellHTML);
                upsellModal = document.getElementById('upsell-modal');

                document.getElementById('close-upsell-modal').addEventListener('click', () => {
                    upsellModal.classList.remove('show');
                });
            }

            upsellRefreshCount = 0;
            upsellShownItems = [];

            renderUpsellItems();
            upsellModal.classList.add('show');
        }

        if (closePaymentModal) {
            closePaymentModal.addEventListener('click', () => {
                paymentModal.classList.remove('show');
            });
        }

        document.getElementById('btn-cod')?.addEventListener('click', () => {
            isCOD = true;
            selectedPaymentMode = 'full';
            sendWhatsAppMessage();
        });

        document.getElementById('btn-pay-now')?.addEventListener('click', () => {
            isCOD = false;
            const checkoutDeliveryEl = document.getElementById('checkout-type-delivery');
            const drawerDeliveryEl = document.getElementById('order-type-delivery');
            const isDelivery = checkoutDeliveryEl ? checkoutDeliveryEl.checked : (drawerDeliveryEl ? drawerDeliveryEl.checked : true);

            if (!isDelivery) {
                selectedPaymentMode = 'full';
                enterUpiStep3(currentOrderTotal);
                return;
            }

            let itemsToPay = currentOrderSubtotal;
            if (appliedCoupon) {
                itemsToPay = Math.max(0, currentOrderSubtotal - discountAmount);
            }
            document.getElementById('pay-items-amount').textContent = itemsToPay;
            document.getElementById('pay-full-amount').textContent = currentOrderTotal;

            const warningEl = document.getElementById('payment-delivery-warning');
            const btnPayFull = document.getElementById('btn-pay-full');

            warningEl.style.display = 'none';
            btnPayFull.style.display = 'block';

            if (deliveryStatus === 'UNKNOWN') {
                warningEl.textContent = 'Delivery charges will be extra charged based on distance.';
                warningEl.style.display = 'block';
            }

            showStep(step2);
        });

        document.getElementById('btn-back-step-1')?.addEventListener('click', () => { showStep(step1); });
        document.getElementById('btn-back-step-2')?.addEventListener('click', () => {
            const checkoutDeliveryEl = document.getElementById('checkout-type-delivery');
            const drawerDeliveryEl = document.getElementById('order-type-delivery');
            const isDelivery = checkoutDeliveryEl ? checkoutDeliveryEl.checked : (drawerDeliveryEl ? drawerDeliveryEl.checked : true);
            showStep(isDelivery ? step2 : step1);
        });

        document.getElementById('btn-pay-items')?.addEventListener('click', () => {
            const checkoutDeliveryEl = document.getElementById('checkout-type-delivery');
            const drawerDeliveryEl = document.getElementById('order-type-delivery');
            const isDelivery = checkoutDeliveryEl ? checkoutDeliveryEl.checked : (drawerDeliveryEl ? drawerDeliveryEl.checked : true);

            if (isDelivery) {
                paymentModal.classList.remove('show');
                document.getElementById('delivery-info-modal').classList.add('show');
            } else {
                selectedPaymentMode = 'items';
                let itemsToPay = currentOrderSubtotal;
                if (appliedCoupon) {
                    itemsToPay = Math.max(0, currentOrderSubtotal - discountAmount);
                }
                enterUpiStep3(itemsToPay);
            }
        });

        document.getElementById('btn-pay-full')?.addEventListener('click', () => {
            selectedPaymentMode = 'full';
            enterUpiStep3(currentOrderTotal);
        });

        document.getElementById('btn-copy-upi')?.addEventListener('click', () => {
            navigator.clipboard.writeText('manjukarmakar3-2@okaxis').then(() => {
                const btn = document.getElementById('btn-copy-upi');
                btn.textContent = 'Copied!';
                setTimeout(() => btn.textContent = 'Copy UPI ID', 2000);
            });
        });

        document.getElementById('btn-i-have-paid')?.addEventListener('click', async () => {
            if (pendingUpiDraft && pendingUpiDraft.isSaved && pendingUpiDraft.orderId && pendingUpiDraft.ctx) {
                // Synchronous launch inside user click avoids mobile/Safari popup blocking
                finalizeAndRedirectOrder(pendingUpiDraft.orderId, pendingUpiDraft.ctx.whatsappUrl, true);
                return;
            }
            const paidBtn = document.getElementById('btn-i-have-paid');
            const origHtml = paidBtn ? paidBtn.innerHTML : '';
            if (paidBtn) {
                paidBtn.disabled = true;
                paidBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Confirming Order...';
            }
            try {
                let res = null;
                if (pendingUpiDraft && pendingUpiDraft.savePromise) {
                    res = await pendingUpiDraft.savePromise;
                }
                if (!res || !res.success) {
                    const amt = Number(document.getElementById('final-pay-amount')?.textContent || currentOrderTotal || 0);
                    res = await ensurePendingUpiOrderSaved(amt);
                }
                if (res && res.success && res.orderId && res.ctx) {
                    finalizeAndRedirectOrder(res.orderId, res.ctx.whatsappUrl, true);
                    return;
                }
                window.showAlert(res?.error || 'Order could not be saved. Please try again.', { title: 'Order Not Placed', icon: '⚠️', type: 'error' });
            } finally {
                if (paidBtn) {
                    paidBtn.disabled = false;
                    paidBtn.innerHTML = origHtml;
                }
            }
        });
    }

    // --- Dynamic Announcement Carousel ---
    function initAnnouncementCarousel() {
        const announcementSection = document.getElementById('announcement');
        const carousel = document.getElementById('announcement-carousel');
        const dotsContainer = document.getElementById('announcement-dots');

        if (!announcementSection || !carousel || !dotsContainer) return;

        fetch(`${ADMIN_API_BASE_URL}/announcements`)
            .then(res => res.json())
            .then(full => {
                const activeImages = (full && Array.isArray(full) ? full : [])
                    .filter(a => (a.isAvailable !== false && a.isActive !== false) && a.image && a.image.trim() !== '' && !a.image.includes('logo.png'))
                    .map(a => a.image);
                if (activeImages.length > 0) {
                    setupCarousel(activeImages);
                } else {
                    loadLocalImages();
                }
            })
            .catch(() => loadLocalImages());

        function loadLocalImages() {
            let maxChecks = 5;
            let validImages = [];
            let checksCompleted = 0;

            const checkDone = () => {
                checksCompleted++;
                if (checksCompleted === maxChecks) {
                    validImages.sort((a, b) => a.index - b.index);
                    const imageUrls = validImages.map(v => v.url);
                    if (imageUrls.length > 0) setupCarousel(imageUrls);
                }
            };

            for (let i = 1; i <= maxChecks; i++) {
                const img = new Image();
                const url = `images/announcements/current-offer${i}.webp`;
                img.onload = () => {
                    validImages.push({ index: i, url: url });
                    checkDone();
                };
                img.onerror = () => checkDone();
                img.src = url;
            }
        }

        function setupCarousel(imageUrls) {
            announcementSection.style.display = 'block';
            carousel.innerHTML = '';
            dotsContainer.innerHTML = '';

            imageUrls.forEach((url, index) => {
                const item = document.createElement('div');
                item.className = 'announcement-slide';
                item.style.width = '100%';
                item.style.flex = '0 0 100%';
                item.style.display = 'flex';
                item.style.justifyContent = 'center';

                const img = document.createElement('img');
                img.src = url;
                img.className = 'announcement-img';
                img.style.width = '100%';
                img.style.maxHeight = '450px';
                img.style.objectFit = 'contain';
                img.style.borderRadius = '10px';
                img.style.transition = 'transform 0.3s ease';
                img.onmouseover = () => img.style.transform = 'scale(1.02)';
                img.onmouseout = () => img.style.transform = 'scale(1)';

                item.appendChild(img);
                carousel.appendChild(item);
            });

            if (imageUrls.length > 1) {
                let currentIndex = 0;
                let autoSlideInterval;

                imageUrls.forEach((_, index) => {
                    const dot = document.createElement('span');
                    dot.style.display = 'inline-block';
                    dot.style.width = '10px';
                    dot.style.height = '10px';
                    dot.style.borderRadius = '50%';
                    dot.style.background = index === 0 ? 'var(--primary-color)' : '#ccc';
                    dot.style.margin = '0 5px';
                    dot.style.cursor = 'pointer';
                    dot.style.transition = 'background 0.3s ease';
                    dot.addEventListener('click', () => goToSlide(index));
                    dotsContainer.appendChild(dot);
                });

                carousel.style.width = '100%';

                const updateCarousel = () => {
                    carousel.style.transform = `translateX(-${currentIndex * 100}%)`;

                    Array.from(dotsContainer.children).forEach((dot, idx) => {
                        dot.style.background = idx === currentIndex ? 'var(--primary-color)' : '#ccc';
                    });
                };

                const nextSlide = () => {
                    currentIndex = (currentIndex + 1) % imageUrls.length;
                    updateCarousel();
                };

                const prevSlide = () => {
                    currentIndex = (currentIndex - 1 + imageUrls.length) % imageUrls.length;
                    updateCarousel();
                };

                const startInterval = () => autoSlideInterval = setInterval(nextSlide, 3500);
                const resetInterval = () => { clearInterval(autoSlideInterval); startInterval(); };

                const goToSlide = (index) => {
                    currentIndex = index;
                    updateCarousel();
                    resetInterval();
                };

                const announcementContainer = announcementSection.querySelector('.announcement-container');
                if (announcementContainer && !document.getElementById('carousel-prev-btn')) {
                    const prevBtn = document.createElement('button');
                    prevBtn.id = 'carousel-prev-btn';
                    prevBtn.innerHTML = '&#10094;';
                    prevBtn.style.cssText = 'position: absolute; top: 50%; left: 20px; transform: translateY(-50%); background: rgba(0,0,0,0.5); color: white; border: none; width: 40px; height: 40px; border-radius: 50%; cursor: pointer; font-size: 1.2rem; z-index: 10; display: flex; align-items: center; justify-content: center; transition: background 0.3s;';
                    prevBtn.onmouseover = () => prevBtn.style.background = 'rgba(0,0,0,0.8)';
                    prevBtn.onmouseout = () => prevBtn.style.background = 'rgba(0,0,0,0.5)';

                    const nextBtn = document.createElement('button');
                    nextBtn.id = 'carousel-next-btn';
                    nextBtn.innerHTML = '&#10095;';
                    nextBtn.style.cssText = 'position: absolute; top: 50%; right: 20px; transform: translateY(-50%); background: rgba(0,0,0,0.5); color: white; border: none; width: 40px; height: 40px; border-radius: 50%; cursor: pointer; font-size: 1.2rem; z-index: 10; display: flex; align-items: center; justify-content: center; transition: background 0.3s;';
                    nextBtn.onmouseover = () => nextBtn.style.background = 'rgba(0,0,0,0.8)';
                    nextBtn.onmouseout = () => nextBtn.style.background = 'rgba(0,0,0,0.5)';

                    announcementContainer.appendChild(prevBtn);
                    announcementContainer.appendChild(nextBtn);

                    prevBtn.addEventListener('click', () => { prevSlide(); resetInterval(); });
                    nextBtn.addEventListener('click', () => { nextSlide(); resetInterval(); });
                }

                startInterval();

                let touchStartX = 0;
                let touchEndX = 0;
                let isDragging = false;

                carousel.addEventListener('touchstart', e => {
                    if (window.innerWidth > 768) return;
                    touchStartX = e.changedTouches[0].screenX;
                    isDragging = true;
                    clearInterval(autoSlideInterval);
                }, { passive: true });

                carousel.addEventListener('touchmove', e => {
                    if (window.innerWidth > 768 || !isDragging) return;
                    touchEndX = e.changedTouches[0].screenX;
                }, { passive: true });

                carousel.addEventListener('touchend', e => {
                    if (window.innerWidth > 768 || !isDragging) return;
                    isDragging = false;
                    touchEndX = e.changedTouches[0].screenX;
                    const diff = touchStartX - touchEndX;
                    if (diff > 50) nextSlide();
                    else if (diff < -50) prevSlide();
                    startInterval();
                }, { passive: true });
            }
        }
    }



    // --- Dynamic Reviews Carousel ("Love from Customers") ---
    const REVIEWS_CACHE_KEY = 'lw_cached_reviews_v1';
    let lwReviewsTimer = null;
    let lwReviewsResizeBound = false;
    let lwReviewsSignature = '';

    function escapeReviewHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function initReviewsCarousel() {
        const reviewsSection = document.getElementById('reviews-section');
        const carousel = document.getElementById('reviews-carousel');
        const dotsContainer = document.getElementById('reviews-dots');
        if (!reviewsSection || !carousel || !dotsContainer) return;

        const shell = carousel.closest('.lw-reviews-shell') || carousel.parentElement;
        let currentReviews = [];
        let currentIndex = 0;
        let isPausedByExpand = false;

        const getVisibleCount = () => {
            if (window.innerWidth <= 640) return 1;
            if (window.innerWidth <= 992) return 2;
            return 3;
        };

        const stopAutoSlide = () => {
            if (lwReviewsTimer) {
                clearInterval(lwReviewsTimer);
                lwReviewsTimer = null;
            }
        };

        const startAutoSlide = () => {
            stopAutoSlide();
            if (isPausedByExpand) return;
            const visible = getVisibleCount();
            if (currentReviews.length <= visible) return;
            lwReviewsTimer = setInterval(() => {
                const maxIdx = Math.max(0, currentReviews.length - getVisibleCount());
                currentIndex = currentIndex >= maxIdx ? 0 : currentIndex + 1;
                updatePosition();
            }, 4500);
        };

        const updatePosition = () => {
            const visible = getVisibleCount();
            const maxIdx = Math.max(0, currentReviews.length - visible);
            if (currentIndex > maxIdx) currentIndex = maxIdx;
            const stepPct = 100 / visible;
            carousel.style.transform = `translateX(-${currentIndex * stepPct}%)`;
            Array.from(dotsContainer.children).forEach((dot, idx) => {
                dot.classList.toggle('active', idx === currentIndex);
            });
        };

        const renderDots = () => {
            dotsContainer.innerHTML = '';
            const visible = getVisibleCount();
            const totalPositions = Math.max(1, currentReviews.length - visible + 1);
            if (totalPositions <= 1) return;

            for (let i = 0; i < totalPositions; i++) {
                const dot = document.createElement('button');
                dot.type = 'button';
                dot.className = 'lw-review-dot' + (i === currentIndex ? ' active' : '');
                dot.setAttribute('aria-label', `Go to review slide ${i + 1}`);
                dot.addEventListener('click', () => {
                    currentIndex = i;
                    updatePosition();
                    startAutoSlide();
                });
                dotsContainer.appendChild(dot);
            }
        };

        const renderReviews = (reviews) => {
            const cleanList = Array.isArray(reviews) ? reviews.filter(r => r && r.isActive !== false && r.reviewText) : [];
            const nextSig = JSON.stringify(cleanList.map(r => [r._id, r.customerName, r.rating, r.dishTag, r.reviewText, r.displayOrder]));
            if (nextSig === lwReviewsSignature && carousel.children.length > 0) return;
            lwReviewsSignature = nextSig;

            currentReviews = cleanList;
            currentIndex = 0;
            isPausedByExpand = false;
            carousel.innerHTML = '';
            dotsContainer.innerHTML = '';

            if (cleanList.length === 0) {
                reviewsSection.style.display = 'none';
                stopAutoSlide();
                return;
            }
            reviewsSection.style.display = '';

            cleanList.forEach((rev) => {
                const name = String(rev.customerName || 'Happy Customer').trim();
                const initial = escapeReviewHtml(name.charAt(0).toUpperCase() || 'L');
                const ratingNum = Math.min(5, Math.max(1, parseInt(rev.rating, 10) || 5));
                const stars = '★'.repeat(ratingNum) + '☆'.repeat(5 - ratingNum);
                const fullText = String(rev.reviewText || '').trim();
                const isLong = fullText.length > 165;
                const shortText = isLong ? fullText.slice(0, 162).trim() + '...' : fullText;
                const dishTag = String(rev.dishTag || '').trim();

                const slide = document.createElement('div');
                slide.className = 'lw-review-slide';

                const card = document.createElement('article');
                card.className = 'lw-review-card';
                card.innerHTML = `
                    <div>
                        <div class="lw-review-top">
                            <span class="lw-review-stars" aria-label="${ratingNum} out of 5 stars">${stars}</span>
                            <span class="lw-review-quote-mark" aria-hidden="true">&rdquo;</span>
                        </div>
                        <p class="lw-review-body">"${escapeReviewHtml(shortText)}"</p>
                        ${isLong ? '<button type="button" class="lw-review-readmore">Read more</button>' : ''}
                    </div>
                    <div class="lw-review-author-row">
                        <div class="lw-review-avatar" aria-hidden="true">${initial}</div>
                        <div class="lw-review-author-meta">
                            <h4 class="lw-review-author-name">${escapeReviewHtml(name)}</h4>
                            ${dishTag ? `<span class="lw-review-dish-tag">${escapeReviewHtml(dishTag)}</span>` : ''}
                        </div>
                    </div>
                `;

                if (isLong) {
                    const bodyEl = card.querySelector('.lw-review-body');
                    const toggleBtn = card.querySelector('.lw-review-readmore');
                    let expanded = false;
                    toggleBtn.addEventListener('click', () => {
                        expanded = !expanded;
                        bodyEl.textContent = `"${expanded ? fullText : shortText}"`;
                        toggleBtn.textContent = expanded ? 'Show less' : 'Read more';
                        isPausedByExpand = expanded;
                        if (expanded) stopAutoSlide();
                        else startAutoSlide();
                    });
                }

                slide.appendChild(card);
                carousel.appendChild(slide);
            });

            if (shell && !document.getElementById('reviews-prev-btn')) {
                const prevBtn = document.createElement('button');
                prevBtn.id = 'reviews-prev-btn';
                prevBtn.type = 'button';
                prevBtn.className = 'lw-reviews-nav-btn lw-reviews-nav-prev';
                prevBtn.setAttribute('aria-label', 'Previous customer review');
                prevBtn.innerHTML = '&#10094;';

                const nextBtn = document.createElement('button');
                nextBtn.id = 'reviews-next-btn';
                nextBtn.type = 'button';
                nextBtn.className = 'lw-reviews-nav-btn lw-reviews-nav-next';
                nextBtn.setAttribute('aria-label', 'Next customer review');
                nextBtn.innerHTML = '&#10095;';

                shell.appendChild(prevBtn);
                shell.appendChild(nextBtn);

                prevBtn.addEventListener('click', () => {
                    const maxIdx = Math.max(0, currentReviews.length - getVisibleCount());
                    currentIndex = currentIndex <= 0 ? maxIdx : currentIndex - 1;
                    updatePosition();
                    startAutoSlide();
                });

                nextBtn.addEventListener('click', () => {
                    const maxIdx = Math.max(0, currentReviews.length - getVisibleCount());
                    currentIndex = currentIndex >= maxIdx ? 0 : currentIndex + 1;
                    updatePosition();
                    startAutoSlide();
                });
            }

            const prevBtnEl = document.getElementById('reviews-prev-btn');
            const nextBtnEl = document.getElementById('reviews-next-btn');
            const hasMoreThanVisible = currentReviews.length > getVisibleCount();
            if (prevBtnEl) prevBtnEl.style.display = hasMoreThanVisible ? 'flex' : 'none';
            if (nextBtnEl) nextBtnEl.style.display = hasMoreThanVisible ? 'flex' : 'none';

            renderDots();
            updatePosition();
            startAutoSlide();
        };

        if (!lwReviewsResizeBound) {
            lwReviewsResizeBound = true;
            let resizeDebounce;
            window.addEventListener('resize', () => {
                clearTimeout(resizeDebounce);
                resizeDebounce = setTimeout(() => {
                    if (currentReviews.length > 0) {
                        const prevBtnEl = document.getElementById('reviews-prev-btn');
                        const nextBtnEl = document.getElementById('reviews-next-btn');
                        const hasMore = currentReviews.length > getVisibleCount();
                        if (prevBtnEl) prevBtnEl.style.display = hasMore ? 'flex' : 'none';
                        if (nextBtnEl) nextBtnEl.style.display = hasMore ? 'flex' : 'none';
                        renderDots();
                        updatePosition();
                        startAutoSlide();
                    }
                }, 150);
            });

            if (shell) {
                shell.addEventListener('mouseenter', stopAutoSlide);
                shell.addEventListener('mouseleave', startAutoSlide);
            }

            let touchStartX = 0;
            let isDragging = false;
            carousel.addEventListener('touchstart', (e) => {
                touchStartX = e.changedTouches[0].screenX;
                isDragging = true;
                stopAutoSlide();
            }, { passive: true });
            carousel.addEventListener('touchend', (e) => {
                if (!isDragging) return;
                isDragging = false;
                const diff = touchStartX - e.changedTouches[0].screenX;
                const maxIdx = Math.max(0, currentReviews.length - getVisibleCount());
                if (diff > 45) currentIndex = currentIndex >= maxIdx ? 0 : currentIndex + 1;
                else if (diff < -45) currentIndex = currentIndex <= 0 ? maxIdx : currentIndex - 1;
                updatePosition();
                startAutoSlide();
            }, { passive: true });
        }

        // 1. Instant cached render (only if cached from real API)
        try {
            const cachedRaw = localStorage.getItem(REVIEWS_CACHE_KEY);
            if (cachedRaw) {
                const cached = JSON.parse(cachedRaw);
                if (Array.isArray(cached) && cached.length > 0) {
                    renderReviews(cached);
                }
            }
        } catch (e) {}

        // 2. Fetch live Customer Reviews from Admin Supabase API
        const apiBase = window.ADMIN_API_BASE_URL || ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? 'http://localhost:5001/api' : 'https://admin.littiwale.co.in/api');
        fetch(`${apiBase}/reviews/public?t=${Date.now()}`, { cache: 'no-store' })
            .then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
            .then(liveReviews => {
                if (Array.isArray(liveReviews)) {
                    try { localStorage.setItem(REVIEWS_CACHE_KEY, JSON.stringify(liveReviews)); } catch (e) {}
                    renderReviews(liveReviews);
                }
            })
            .catch(err => {
                console.warn('Live customer reviews fetch fallback:', err.message);
                if (carousel.children.length === 0) {
                    reviewsSection.style.display = 'none';
                }
            });
    }

    document.addEventListener('littiWaleLocationSelected', function (e) {
        currentLocationFilter = e.detail; // 'cloud' or 'outlet'
        const path = window.location.pathname;
        const isMenuPage = path.includes('menu.html') || path.endsWith('/menu') || path.endsWith('/menu/') || document.body.classList.contains('menu-page');

        if (isMenuPage) {
            const filteredPool = currentLocationFilter === 'cloud' ? getCloudMenuItems() : menuData;
            currentFilteredData = filteredPool;
            if (currentLocationFilter === 'outlet') {
                currentDietaryFilter = 'veg';
            }
            setupFilters(filteredPool);
            renderMenu(filteredPool);
        }
    });

    // Auto Festive Treats Offer State & Visual Strip
    window.getFestiveOfferState = function (netSubtotal) {
        const cfg = window.lwFestiveOfferConfig;
        if (!cfg || cfg.isActive === false || !Array.isArray(cfg.tiers) || cfg.tiers.length === 0) {
            return { isActive: false, title: '', subtitle: '', tiers: [], unlockedTier: null, nextTier: null, amountNeeded: 0, progressPct: 0 };
        }
        const sortedTiers = [...cfg.tiers]
            .filter(t => Number(t.minAmount) > 0 && String(t.giftName || '').trim())
            .sort((a, b) => Number(a.minAmount) - Number(b.minAmount));
        if (sortedTiers.length === 0) {
            return { isActive: false, title: cfg.title || 'Festive Treats!', subtitle: cfg.subtitle || '', tiers: [], unlockedTier: null, nextTier: null, amountNeeded: 0, progressPct: 0 };
        }
        const amt = Math.max(0, Number(netSubtotal) || 0);
        let unlockedTier = null;
        let nextTier = null;
        for (let i = 0; i < sortedTiers.length; i++) {
            if (amt >= Number(sortedTiers[i].minAmount)) {
                unlockedTier = sortedTiers[i];
            } else {
                nextTier = sortedTiers[i];
                break;
            }
        }
        const targetAmount = nextTier ? Number(nextTier.minAmount) : Number(unlockedTier.minAmount);
        const amountNeeded = nextTier ? Math.max(0, Math.ceil(targetAmount - amt)) : 0;
        const progressPct = targetAmount > 0 ? Math.min(100, Math.round((amt / targetAmount) * 100)) : 100;
        return {
            isActive: true,
            title: cfg.title || 'Festive Treats!',
            subtitle: cfg.subtitle || '',
            tiers: sortedTiers,
            unlockedTier,
            nextTier,
            amountNeeded,
            progressPct
        };
    };

    function buildFestiveNudgeCardHtml(state) {
        if (!state || !state.isActive) return '';
        const previewTier = state.nextTier || state.unlockedTier;
        const previewImg = previewTier && previewTier.image ? resolveAssetUrl(previewTier.image) : '';
        const headline = state.unlockedTier
            ? (state.nextTier
                ? `🎉 <strong>FREE ${state.unlockedTier.giftName}</strong> unlocked! Add <strong>₹${state.amountNeeded}</strong> more for <strong>FREE ${state.nextTier.giftName}</strong>`
                : `🏆 <strong>FREE ${state.unlockedTier.giftName}</strong> added to your order!`)
            : `🎁 Add <strong>₹${state.amountNeeded}</strong> more to unlock <strong>FREE ${state.nextTier.giftName}</strong>!`;
        return `
            <div class="lw-festive-nudge-box">
                <div class="lw-festive-nudge-top">
                    ${previewImg ? `<img src="${previewImg}" alt="" class="lw-festive-nudge-thumb" onerror="this.style.display='none'">` : `<span style="font-size:20px;">🎁</span>`}
                    <div class="lw-festive-nudge-text">${headline}</div>
                </div>
                <div class="lw-festive-progress-track">
                    <div class="lw-festive-progress-fill" style="width:${state.progressPct}%;"></div>
                </div>
            </div>
        `;
    }

    function renderMenuFreeGiftBanner() {
        const host = document.querySelector('.lw-menu-content-container');
        if (!host) return;
        let strip = document.getElementById('lw-festive-offer-strip');
        const rawFoodSubtotal = cart.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0);
        const state = window.getFestiveOfferState(Math.max(0, rawFoodSubtotal));

        if (!state || !state.isActive || !state.tiers.length) {
            if (strip) strip.remove();
            return;
        }

        if (!strip) {
            strip = document.createElement('div');
            strip.id = 'lw-festive-offer-strip';
            strip.className = 'lw-festive-offer-strip';
            host.prepend(strip);
        }

        strip.innerHTML = `
            <div class="lw-festive-strip-head">
                <span class="lw-festive-strip-title">🎁 ${state.title}</span>
                <span class="lw-festive-strip-sub">${state.unlockedTier ? `Unlocked: FREE ${state.unlockedTier.giftName} ✓` : 'Auto-added in cart — no coupon needed'}</span>
            </div>
            <div class="lw-festive-strip-grid">
                ${state.tiers.map(t => {
                    const isUnlocked = state.unlockedTier && Number(state.unlockedTier.minAmount) === Number(t.minAmount);
                    const img = resolveAssetUrl(t.image || '');
                    return `
                        <div class="lw-festive-tier-pill ${isUnlocked ? 'unlocked' : ''}">
                            ${img ? `<img src="${img}" alt="${t.giftName}" class="lw-festive-tier-img" onerror="this.src='images/logo.png'">` : `<div class="lw-festive-tier-img lw-festive-tier-fallback">🎁</div>`}
                            <div class="lw-festive-tier-meta">
                                <span class="lw-festive-tier-min">Order ₹${t.minAmount}+</span>
                                <span class="lw-festive-tier-gift">FREE ${t.giftName}</span>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }
    window.renderMenuFreeGiftBanner = renderMenuFreeGiftBanner;

    try { initMenu(); } catch (e) { console.error("Menu failed", e); }
    // try { initAnnouncementCarousel(); } catch(e) { console.error("Slider failed", e); }
    try { initReviewsCarousel(); } catch (e) { console.error("Reviews failed", e); }
    try { initReels(); } catch (e) { console.error("Reels failed", e); }
    try { setupCartDrawer(); initCart(); } catch (e) { console.error("Cart init failed", e); }

    // Checkout specific initialization
    const checkoutTypeDel = document.getElementById('checkout-type-delivery');
    const checkoutTypeTake = document.getElementById('checkout-type-takeaway');
    const checkoutAddressBlock = document.getElementById('checkout-address-block') || document.getElementById('checkout-address')?.parentElement;
    const takeawayInfoBlock = document.getElementById('checkout-takeaway-info-block');
    const sameWhatsAppChk = document.getElementById('same-whatsapp-chk');
    const customWhatsAppWrap = document.getElementById('custom-whatsapp-wrap');

    if (sameWhatsAppChk && customWhatsAppWrap) {
        sameWhatsAppChk.addEventListener('change', () => {
            if (sameWhatsAppChk.checked) {
                customWhatsAppWrap.style.display = 'none';
            } else {
                customWhatsAppWrap.style.display = 'block';
                document.getElementById('checkout-whatsapp')?.focus();
            }
        });
    }

    if (checkoutTypeDel && checkoutTypeTake) {
        const savedOrderType = localStorage.getItem('littiWaleOrderType') || 'delivery';
        let cachedUserDeliveryAddress = '';
        let cachedUserDeliveryLandmark = '';

        const updateAddressVisibility = () => {
            const addrInput = document.getElementById('checkout-address');
            const landmarkInput = document.getElementById('checkout-landmark');
            const delLabel = checkoutTypeDel.closest('.order-type-label');
            const takeLabel = checkoutTypeTake.closest('.order-type-label');
            if (delLabel) delLabel.style.borderColor = checkoutTypeDel.checked ? 'var(--primary-color)' : '#444';
            if (takeLabel) takeLabel.style.borderColor = checkoutTypeTake.checked ? 'var(--primary-color)' : '#444';

            if (checkoutTypeTake.checked) {
                if (addrInput && addrInput.value.trim() && !addrInput.value.toLowerCase().includes('self pickup')) {
                    cachedUserDeliveryAddress = addrInput.value.trim();
                }
                if (landmarkInput && landmarkInput.value.trim()) {
                    cachedUserDeliveryLandmark = landmarkInput.value.trim();
                }
                if (checkoutAddressBlock) checkoutAddressBlock.style.display = 'none';
                if (takeawayInfoBlock) takeawayInfoBlock.style.display = 'block';
                localStorage.setItem('littiWaleOrderType', 'takeaway');
            } else {
                if (checkoutAddressBlock) checkoutAddressBlock.style.display = 'block';
                if (takeawayInfoBlock) takeawayInfoBlock.style.display = 'none';
                localStorage.setItem('littiWaleOrderType', 'delivery');

                // Restore delivery address & landmark seamlessly (cached -> selected saved pill -> profile -> addresses[0])
                if (addrInput) {
                    const currentVal = addrInput.value.trim();
                    if (!currentVal || currentVal.toLowerCase().includes('self pickup')) {
                        let restoredAddr = cachedUserDeliveryAddress;
                        let restoredLandmark = cachedUserDeliveryLandmark;
                        if (!restoredAddr && Array.isArray(customerSavedAddressesCache) && customerSavedAddressesCache.length > 0) {
                            const picked = customerSavedAddressesCache.find(a => a.id === selectedSavedAddressId)
                                || customerSavedAddressesCache.find(a => a.isDefault)
                                || customerSavedAddressesCache[0];
                            if (picked && picked.address) {
                                restoredAddr = picked.address;
                                restoredLandmark = restoredLandmark || picked.landmark || '';
                            }
                        }
                        if (!restoredAddr) {
                            const fallbackProfile = (() => { try { return JSON.parse(localStorage.getItem('littiwale_customer_profile') || '{}'); } catch (e) { return {}; } })();
                            const realProfileAddr = (fallbackProfile.address && !fallbackProfile.address.toLowerCase().includes('self pickup')) ? fallbackProfile.address : '';
                            const arrayAddrObj = Array.isArray(fallbackProfile.addresses) ? (fallbackProfile.addresses.find(a => a.isDefault) || fallbackProfile.addresses[0]) : null;
                            restoredAddr = realProfileAddr || (arrayAddrObj && arrayAddrObj.address) || '';
                            restoredLandmark = restoredLandmark || fallbackProfile.landmark || (arrayAddrObj && arrayAddrObj.landmark) || '';
                        }
                        addrInput.value = restoredAddr || '';
                        if (landmarkInput && !landmarkInput.value.trim() && restoredLandmark) {
                            landmarkInput.value = restoredLandmark;
                        }
                    }
                }
                if (Array.isArray(customerSavedAddressesCache) && customerSavedAddressesCache.length > 0) {
                    renderSavedAddressPills(customerSavedAddressesCache);
                }
            }
            if (typeof updateCartUI === 'function') updateCartUI();
        };

        if (savedOrderType === 'takeaway') {
            checkoutTypeTake.checked = true;
        } else {
            checkoutTypeDel.checked = true;
        }
        updateAddressVisibility();

        checkoutTypeDel.addEventListener('change', updateAddressVisibility);
        checkoutTypeTake.addEventListener('change', updateAddressVisibility);
    }

    // UI Drawer Handlers (Get Deals & Menu)
    const getDealsDrawer = document.getElementById('get-deals-drawer');
    const menuNavDrawer = document.getElementById('menu-nav-drawer');

    const openDrawer = (drawer) => {
        if (drawer) {
            drawer.classList.add('open');
            document.body.style.overflow = 'hidden';

            // Auto-close mobile menu if open
            const navLinks = document.querySelector('.nav-links');
            if (navLinks && navLinks.classList.contains('active')) {
                navLinks.classList.remove('active');
            }
        }
    };

    const closeDrawers = () => {
        if (getDealsDrawer) getDealsDrawer.classList.remove('open');
        if (menuNavDrawer) menuNavDrawer.classList.remove('open');
        document.body.style.overflow = '';
    };

    document.querySelectorAll('.nav-get-deals-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            window.location.href = '/menu';
        });
    });

    document.querySelectorAll('.nav-menu-drawer-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();

            // Check if we are not on index.html
            if (window.location.pathname.indexOf('index.html') === -1 && window.location.pathname.length > 2) {
                window.location.href = 'index.html#menu-section';
                return;
            }

            openDrawer(menuNavDrawer);
        });
    });

    document.querySelectorAll('.close-sheet-btn, .nav-bottom-sheet-overlay').forEach(btn => {
        btn.addEventListener('click', closeDrawers);
    });

    // --- 5th Floating Button (#filter-fab) Opens Zomato Category Popup ---
    const filterFab = document.getElementById('filter-fab');
    const menuCatOverlay = document.getElementById('lw-menu-cat-overlay');
    const menuCatClose = document.getElementById('lw-menu-cat-close');
    if (filterFab) {
        filterFab.addEventListener('click', (e) => {
            e.preventDefault();
            openZomatoCategoryPopup();
        });
    }
    if (menuCatOverlay) {
        menuCatOverlay.addEventListener('click', closeZomatoCategoryPopup);
    }
    if (menuCatClose) {
        menuCatClose.addEventListener('click', closeZomatoCategoryPopup);
    }
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeZomatoCategoryPopup();
    });

    // =========================================================================
    // MENU SEARCH MODULE v2 — Live Autocomplete + Filter
    // Isolated: reads menuData & menuImageMap from enclosing DOMContentLoaded closure.
    // =========================================================================
    (function initMenuSearch() {
        // Only activate on the full menu page
        if (!window.location.pathname.includes('menu.html') && !window.location.pathname.endsWith('/menu') && !document.body.classList.contains('menu-page')) return;

        // ── Cache DOM nodes once — avoids repeated querying on scroll ────────
        var searchInput = document.getElementById('menu-search-input');
        var dropdown = document.getElementById('menu-search-dropdown');
        var clearBtn = document.getElementById('menu-search-clear');
        var filterNotice = document.getElementById('lw-search-filter-notice');
        var clearLink = document.getElementById('lw-clear-search-link');
        var stickyBar = document.getElementById('lw-search-sticky-bar');
        var spacer = document.getElementById('lw-search-spacer');
        var navbar = document.querySelector('.navbar');

        if (!searchInput || !dropdown || !clearBtn) return; // safety guard

        var lwHighlightTimer = null;
        var lwDropdownActive = false;
        var lwActiveIndex = -1;
        var lwCurrentQuery = '';

        // ── Helper: strip (Half)/(Full) suffix ────────────────────────────────
        function lwStripVariant(name) {
            return name.replace(/\s*\((half|full)\)\s*/gi, '').trim();
        }

        // ── Helper: escape regex special chars ────────────────────────────────
        function lwEscapeRe(str) {
            return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        }

        // ── Helper: bold-highlight matching substring ─────────────────────────
        function lwHighlightMatch(text, query) {
            if (!query) return text;
            return text.replace(new RegExp('(' + lwEscapeRe(query) + ')', 'gi'), '<mark>$1</mark>');
        }

        // ── Helper: deduplicate by base name + category ───────────────────────
        function lwDeduplicateItems(items) {
            var seen = new Set();
            return items.filter(function (item) {
                var key = lwStripVariant(item.name).toLowerCase() + '||' + (item.category || '');
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });
        }

        // ── Toggle clear button via CSS class (scroll-proof) ──────────────────
        // CSS rule: #menu-search-input.lw-has-text ~ #menu-search-clear { opacity:1; pointer-events:auto; }
        function lwSyncClearBtn(hasText) {
            if (hasText) {
                searchInput.classList.add('lw-has-text');
            } else {
                searchInput.classList.remove('lw-has-text');
            }
        }

        // ── Smart Menu Search Algorithm (Synonyms, Multi-token & Typo Tolerance) ──
        var LW_MENU_SYNONYMS = {
            'rice': ['rice', 'chawal', 'bhat', 'basmati', 'fried rice', 'pulao', 'khichdi'],
            'chawal': ['rice', 'chawal', 'bhat', 'basmati'],
            'bhat': ['rice', 'chawal', 'bhat'],
            'extra': ['extra', 'extras', 'addon', 'add-on', 'side', 'sides'],
            'extras': ['extra', 'extras', 'addon', 'add-on', 'side', 'sides'],
            'roti': ['roti', 'chapati', 'paratha', 'naan', 'phulka', 'bread', 'laccha', 'chakuli'],
            'chapati': ['roti', 'chapati', 'paratha', 'phulka'],
            'paratha': ['paratha', 'roti', 'laccha', 'lacha'],
            'pitha': ['pitha', 'chakuli'],
            'dahi': ['dahi', 'curd', 'raita', 'yogurt'],
            'curd': ['dahi', 'curd', 'raita', 'yogurt'],
            'sabzi': ['sabzi', 'curry', 'bhaji', 'tarkari', 'gravy'],
            'paneer': ['paneer', 'panir', 'cheese', 'cottage cheese'],
            'chicken': ['chicken', 'chiken', 'chikn', 'murgh', 'murg', 'nonveg', 'non-veg'],
            'egg': ['egg', 'anda', 'ande', 'omlet', 'omelette', 'nonveg'],
            'litti': ['litti', 'liti', 'sattu', 'chokha'],
            'chokha': ['chokha', 'bharta', 'aloo', 'baingan'],
            'noodles': ['noodles', 'noodle', 'nodles', 'hakka', 'chowmein', 'chow'],
            'drink': ['drink', 'drinks', 'cold drink', 'pepsi', 'coke', 'beverage', 'water'],
            'sweet': ['sweet', 'sweets', 'mithai', 'dessert', 'gulab jamun']
        };

        function lwLevenshtein(a, b) {
            if (a === b) return 0;
            if (a.length === 0) return b.length;
            if (b.length === 0) return a.length;
            var matrix = [];
            for (var i = 0; i <= b.length; i++) matrix[i] = [i];
            for (var j = 0; j <= a.length; j++) matrix[0][j] = j;
            for (var i = 1; i <= b.length; i++) {
                for (var j = 1; j <= a.length; j++) {
                    if (b.charAt(i - 1) === a.charAt(j - 1)) {
                        matrix[i][j] = matrix[i - 1][j - 1];
                    } else {
                        matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
                    }
                }
            }
            return matrix[b.length][a.length];
        }

        function lwScoreDish(dish, query) {
            if (!query) return 1;
            var q = query.trim().toLowerCase();
            if (!q) return 1;

            var name = (dish.name || '').toLowerCase();
            var cat = (dish.category || '').toLowerCase();
            var desc = (dish.description || '').toLowerCase();
            var kw = (dish.keywords || '').toLowerCase();

            var score = 0;

            if (name === q) score += 200;
            else if (name.startsWith(q)) score += 120;
            else if (name.includes(q)) score += 80;
            else if (lwLevenshtein(name, q) <= (q.length <= 4 ? 1 : 2)) score += 140;

            if (cat === q) score += 50;
            else if (cat.includes(q)) score += 30;

            if (kw && kw.includes(q)) score += 70;

            var tokens = q.split(/\s+/).filter(Boolean);
            var allTokensMatched = true;

            tokens.forEach(function (token) {
                var tokenMatched = false;
                if (name.includes(token)) { score += 30; tokenMatched = true; }
                if (cat.includes(token)) { score += 18; tokenMatched = true; }
                if (kw.includes(token)) { score += 25; tokenMatched = true; }
                if (desc.includes(token)) { score += 6; tokenMatched = true; }

                var synList = LW_MENU_SYNONYMS[token] || [];
                if (!synList.length) {
                    for (var k in LW_MENU_SYNONYMS) {
                        if (lwLevenshtein(token, k) <= (token.length <= 4 ? 1 : 2)) {
                            synList = LW_MENU_SYNONYMS[k];
                            score += 15;
                            break;
                        }
                    }
                }
                for (var i = 0; i < synList.length; i++) {
                    var s = synList[i];
                    if (name === s) { score += 60; tokenMatched = true; }
                    else if (name.includes(s)) { score += 20; tokenMatched = true; }
                    if (kw.includes(s)) { score += 20; tokenMatched = true; }
                    if (cat.includes(s)) { score += 12; tokenMatched = true; }
                    if (desc.includes(s)) { score += 4; tokenMatched = true; }
                }

                if (!tokenMatched) {
                    var hayWords = (name + ' ' + cat + ' ' + desc + ' ' + kw).split(/[\s,()•+\\/-]+/).filter(Boolean);
                    var maxDist = token.length <= 4 ? 1 : 2;
                    var fuzzy = hayWords.some(function (w) { return lwLevenshtein(token, w) <= maxDist; });
                    if (fuzzy) { score += 12; tokenMatched = true; }
                }

                if (!tokenMatched) allTokensMatched = false;
            });

            return allTokensMatched ? score : 0;
        }

        function lwSmartSearch(items, query) {
            if (!query || !query.trim()) return items || [];
            var q = query.trim();
            var scored = (items || [])
                .map(function (d) { return { dish: d, score: lwScoreDish(d, q) }; })
                .filter(function (s) { return s.score > 0; })
                .sort(function (a, b) { return b.score - a.score; })
                .map(function (s) { return s.dish; });
            return scored;
        }

        // ── Build dropdown suggestion list ────────────────────────────────────
        function lwRenderDropdown(query) {
            dropdown.innerHTML = '';
            lwActiveIndex = -1;

            var q = query.trim().toLowerCase();
            if (!q) { lwCloseDropdown(); return; }

            if (!menuData || !menuData.length) {
                dropdown.innerHTML = '<div class="lw-no-results">Loading menu\u2026</div>';
                dropdown.style.display = 'block';
                lwDropdownActive = true;
                return;
            }

            var matched = lwSmartSearch(menuData, q);
            var unique = lwDeduplicateItems(matched);

            if (!unique.length) {
                dropdown.innerHTML = '<div class="lw-no-results">No items found for \u201c<strong style="color:#f4b400">' + lwEscapeHTML(query) + '</strong>\u201d</div>';
                dropdown.style.display = 'block';
                lwDropdownActive = true;
                return;
            }

            var frag = document.createDocumentFragment();
            unique.slice(0, 10).forEach(function (item, idx) {
                var displayName = lwStripVariant(item.name);
                var imgSrc = getItemImage(item.name);

                var el = document.createElement('div');
                el.className = 'lw-suggestion-item';
                el.setAttribute('role', 'option');
                el.setAttribute('data-idx', idx);
                el.setAttribute('data-name', displayName);
                el.setAttribute('data-cat', item.category || '');
                el.innerHTML =
                    '<img src="' + imgSrc + '" class="lw-suggestion-icon" loading="lazy" onerror="this.src=\'images/logo.png\'" alt="">' +
                    '<div class="lw-suggestion-text">' +
                    '<span class="lw-suggestion-name">' + lwHighlightMatch(displayName, query.trim()) + '</span>' +
                    '<span class="lw-suggestion-cat">' + lwEscapeHTML(item.category || '') + '</span>' +
                    '</div>' +
                    '<i class="fas fa-chevron-right" style="font-size:0.7rem;color:#555;flex-shrink:0;"></i>';

                // mousedown fires before blur, so selection registers before input loses focus
                el.addEventListener('mousedown', function (e) {
                    e.preventDefault();
                    lwSelectSuggestion(displayName);
                });
                frag.appendChild(el);
            });

            dropdown.appendChild(frag);
            dropdown.style.display = 'block';
            lwDropdownActive = true;
        }

        // ── XSS-safe HTML escape ──────────────────────────────────────────────
        function lwEscapeHTML(str) {
            return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        }

        // ── Keyboard: move focus within dropdown ──────────────────────────────
        function lwMoveFocus(dir) {
            var items = dropdown.querySelectorAll('.lw-suggestion-item');
            if (!items.length) return;
            if (items[lwActiveIndex]) items[lwActiveIndex].classList.remove('lw-active');
            lwActiveIndex = (lwActiveIndex + dir + items.length) % items.length;
            if (items[lwActiveIndex]) {
                items[lwActiveIndex].classList.add('lw-active');
                items[lwActiveIndex].scrollIntoView({ block: 'nearest' });
            }
        }

        // ── Close dropdown ────────────────────────────────────────────────────
        function lwCloseDropdown() {
            dropdown.style.display = 'none';
            lwDropdownActive = false;
            lwActiveIndex = -1;
        }

        // ── Select a suggestion ───────────────────────────────────────────────
        function lwSelectSuggestion(displayName) {
            searchInput.value = displayName;
            lwSyncClearBtn(true);
            lwCloseDropdown();
            lwApplySearchFilter(displayName);
            requestAnimationFrame(function () {
                setTimeout(function () { lwScrollToAndHighlight(displayName); }, 120);
            });
        }

        // ── Apply search filter ───────────────────────────────────────────────
        // Filters menuData by text query, passes result to existing renderMenu().
        // renderMenu() internally re-applies currentDietaryFilter, so
        // combination "Veg filter + search keyword" works automatically.
        function lwApplySearchFilter(query) {
            lwCurrentQuery = query;
            var q = query.trim().toLowerCase();
            if (!q) { lwResetSearch(); return; }

            var matched = lwSmartSearch(menuData, q);

            if (filterNotice) filterNotice.style.display = 'block';
            renderMenu(matched); // renderMenu applies currentDietaryFilter internally
        }

        // ── Full reset: restore original menu state ───────────────────────────
        function lwResetSearch() {
            lwCurrentQuery = '';
            searchInput.value = '';
            lwSyncClearBtn(false);
            if (filterNotice) filterNotice.style.display = 'none';
            lwCloseDropdown();
            // currentFilteredData = menuData (set by initMenuDisplay on menu.html)
            renderMenu(currentFilteredData);
        }

        // ── Scroll to + pulse-highlight the first matching card ───────────────
        function lwScrollToAndHighlight(displayName) {
            var allCards = document.querySelectorAll('.menu-card');
            var targetCard = null;
            var qLower = displayName.toLowerCase();

            // Exact title match first
            for (var i = 0; i < allCards.length; i++) {
                var titleEl = allCards[i].querySelector('.menu-card-title');
                if (titleEl && titleEl.textContent.trim().toLowerCase() === qLower) {
                    targetCard = allCards[i]; break;
                }
            }
            // Partial match fallback
            if (!targetCard) {
                for (var j = 0; j < allCards.length; j++) {
                    var tEl = allCards[j].querySelector('.menu-card-title');
                    if (tEl && tEl.textContent.trim().toLowerCase().includes(qLower)) {
                        targetCard = allCards[j]; break;
                    }
                }
            }

            if (targetCard) {
                var navH = navbar ? navbar.offsetHeight : 70;
                var stickyH = stickyBar ? stickyBar.offsetHeight : 0;
                var offset = navH + stickyH + 12;
                var topPos = targetCard.getBoundingClientRect().top + window.scrollY - offset;
                window.scrollTo({ top: topPos, behavior: 'smooth' });

                clearTimeout(lwHighlightTimer);
                targetCard.classList.remove('lw-search-highlight');
                void targetCard.offsetWidth; // force reflow to restart CSS animation
                targetCard.classList.add('lw-search-highlight');
                lwHighlightTimer = setTimeout(function () {
                    targetCard.classList.remove('lw-search-highlight');
                }, 1600);
            }
        }

        // ================================================================
        // STICKY BAR SETUP
        // 1. Set --lw-nav-h to real navbar height.
        // 2. Match spacer height to sticky bar so layout doesn't jump.
        // 3. Add .lw-scrolled shadow when bar is sticking.
        // ================================================================
        (function lwSetupSticky() {
            if (!stickyBar) return;

            function lwSyncDimensions() {
                var navH = navbar ? navbar.offsetHeight : 64;
                var outletBar = document.getElementById('lw-outlet-bar');
                var outletH = outletBar ? outletBar.offsetHeight : 0;
                document.documentElement.style.setProperty('--lw-nav-h', navH + 'px');
                document.documentElement.style.setProperty('--lw-outlet-bar-h', outletH + 'px');
                // position:sticky stays in document flow, so spacer must remain 0 to avoid extra gap
                if (spacer) spacer.style.height = '0px';
            }

            lwSyncDimensions();
            window.addEventListener('resize', lwSyncDimensions, { passive: true });

            window.addEventListener('scroll', function () {
                var headerBottom = document.querySelector('.lw-menu-brand-header')?.getBoundingClientRect().bottom ?? 999;
                if (headerBottom <= (navbar ? navbar.offsetHeight : 64)) {
                    stickyBar.classList.add('lw-scrolled');
                } else {
                    stickyBar.classList.remove('lw-scrolled');
                }
            }, { passive: true });
        })();

        // ================================================================
        // EVENT LISTENERS — all on cached nodes, registered once
        // ================================================================

        // Typing
        searchInput.addEventListener('input', function () {
            var val = searchInput.value;
            lwSyncClearBtn(val.length > 0);
            lwRenderDropdown(val);
            if (val.trim().length >= 2) {
                lwApplySearchFilter(val.trim());
            } else if (val.trim().length === 0) {
                lwResetSearch();
            }
        });

        // Keyboard navigation
        searchInput.addEventListener('keydown', function (e) {
            switch (e.key) {
                case 'ArrowDown':
                    e.preventDefault();
                    if (!lwDropdownActive) lwRenderDropdown(searchInput.value);
                    lwMoveFocus(1);
                    break;
                case 'ArrowUp':
                    e.preventDefault();
                    lwMoveFocus(-1);
                    break;
                case 'Enter':
                    e.preventDefault();
                    var activeItem = dropdown.querySelector('.lw-suggestion-item.lw-active');
                    if (activeItem) {
                        lwSelectSuggestion(activeItem.dataset.name);
                    } else {
                        lwCloseDropdown();
                        lwApplySearchFilter(searchInput.value.trim());
                    }
                    break;
                case 'Escape':
                    if (lwDropdownActive) {
                        lwCloseDropdown();
                    } else {
                        lwResetSearch();
                    }
                    break;
            }
        });

        // Clear button — single DOM node, always works even when page is scrolled
        clearBtn.addEventListener('click', lwResetSearch);

        // Inline "clear search" link in filter notice banner
        if (clearLink) {
            clearLink.addEventListener('click', function (e) {
                e.preventDefault();
                lwResetSearch();
                searchInput.focus();
            });
        }

        // Close dropdown on outside click
        document.addEventListener('click', function (e) {
            if (!e.target.closest('#menu-search-wrapper')) {
                lwCloseDropdown();
            }
        }, { passive: true });

        // Reopen dropdown on re-focus if already has a query
        searchInput.addEventListener('focus', function () {
            if (searchInput.value.trim().length >= 1) {
                lwRenderDropdown(searchInput.value);
            }
        });

    })(); // end initMenuSearch IIFE
    // =========================================================================

});

// --- Multi-Partner Modal Logic ---
window.openPartnerModal = function () {
    const modal = document.getElementById('partner-popup');
    if (modal) {
        modal.style.display = 'flex';
        setTimeout(() => modal.classList.add('show'), 10);
        document.body.style.overflow = 'hidden';
    }
};

window.closePartnerModal = function () {
    const modal = document.getElementById('partner-popup');
    if (modal) {
        modal.classList.remove('show');
        setTimeout(() => modal.style.display = 'none', 300);
        document.body.style.overflow = '';
    }
};

document.addEventListener('DOMContentLoaded', () => {
    const partnerModal = document.getElementById('partner-popup');
    const closeBtn = document.getElementById('close-partner-popup');

    if (closeBtn) {
        closeBtn.addEventListener('click', window.closePartnerModal);
    }

    if (partnerModal) {
        partnerModal.addEventListener('click', (e) => {
            // Close if clicking outside the modal content
            if (e.target === partnerModal) {
                window.closePartnerModal();
            }
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && partnerModal?.classList.contains('show')) {
            window.closePartnerModal();
        }
    });
});

// Live Sync Hero & About Us from Admin Panel API
async function initLiveSiteSettings() {
    try {
        const res = await fetch(`${ADMIN_API_BASE_URL}/settings`);
        const settingsList = await res.json();
        if (settingsList && settingsList.length > 0) {
            const s = settingsList[0];

            // Hero Section Updates
            if (s.heroTagline) {
                const tagEl = document.querySelector('.hero-subtitle') || document.querySelector('.badge-text');
                if (tagEl) tagEl.textContent = s.heroTagline;
            }
            if (s.heroTitle) {
                const titleEl = document.querySelector('.hero-title');
                if (titleEl) titleEl.textContent = s.heroTitle;
            }
            if (s.heroDesc) {
                const descEl = document.querySelector('.hero-description');
                if (descEl) descEl.textContent = s.heroDesc;
            }

            // About Us Section Updates
            if (s.aboutHeading) {
                const headingEl = document.querySelector('#about .section-title') || document.querySelector('#about h2');
                if (headingEl) headingEl.textContent = s.aboutHeading;
            }
            if (s.aboutStoryTitle) {
                const storyTitleEl = document.querySelector('.about-card-story h3') || document.querySelector('.about-card h3');
                if (storyTitleEl) storyTitleEl.textContent = s.aboutStoryTitle;
            }
            if (s.statNum) {
                const statNumEl = document.querySelector('.stat-number') || document.querySelector('#about .badge-text strong');
                if (statNumEl) statNumEl.textContent = s.statNum;
            }
            if (s.statText) {
                const statTextEl = document.querySelector('.stat-label') || document.querySelector('#about .badge-text span');
                if (statTextEl) statTextEl.textContent = s.statText;
            }
            if (s.aboutImage) {
                const aboutImgEl = document.querySelector('.about-card-image img') || document.querySelector('#about img');
                if (aboutImgEl) aboutImgEl.src = s.aboutImage;
            }
        }
    } catch (e) {
        console.warn('Could not sync live site settings:', e);
    }
}

// ==========================================================================
// LIVE CUSTOMER ORDER STATUS TRACKER & POLLING
// Clean up any legacy floating widgets if present
document.getElementById('live-order-pill')?.remove();
document.getElementById('order-animation-modal')?.remove();
document.getElementById('live-order-tracker')?.remove();

// ==========================================================================
// CUSTOMER MY ORDERS & SAVED PROFILE MODULE (ZERO-FRICTION FLOW)
// ==========================================================================
// ZERO-FRICTION CUSTOMER ACCOUNT & ORDERS DRAWER
// ==========================================================================
window.cachedCustomerOrders = [];

const CUSTOMER_API_BASE_URL = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:5001/api'
    : 'https://admin.littiwale.co.in/api';

function ensureCustomerDrawerInDOM() {
    if (document.getElementById('customer-orders-drawer')) return;

    const drawerHtml = `
        <div id="customer-orders-drawer" class="customer-orders-drawer">
            <div class="customer-orders-overlay" onclick="window.closeCustomerOrdersDrawer()"></div>
            <div class="customer-orders-panel">
                <div class="cust-drawer-header">
                    <div class="cust-drawer-title">
                        <span>My Account & Orders</span>
                    </div>
                    <button type="button" class="cust-drawer-close" onclick="window.closeCustomerOrdersDrawer()" title="Close Drawer">✕</button>
                </div>
                <div id="customer-drawer-content" class="cust-drawer-body">
                    <!-- Dynamic views injected here -->
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', drawerHtml);
}

window.openCustomerOrdersDrawer = function () {
    // If not on orders.html, navigate directly to dedicated orders page
    if (!window.location.pathname.includes('orders.html')) {
        window.location.href = 'orders.html';
        return;
    }
    window.renderCustomerOrdersUI();
};

window.closeCustomerOrdersDrawer = function () {
    const drawer = document.getElementById('customer-orders-drawer');
    if (drawer) {
        drawer.classList.remove('open');
        document.body.style.overflow = '';
    }
};

window.renderCustomerOrdersUI = function () {
    const profile = JSON.parse(localStorage.getItem('littiwale_customer_profile') || localStorage.getItem('littiwale_customer_user') || '{}');
    const savedPhone = localStorage.getItem('littiwale_customer_phone') || profile.phone;
    const identifier = savedPhone || profile.email;

    if (identifier) {
        window.fetchCustomerOrders(identifier);
    } else {
        if (window.location.pathname.includes('orders.html') || window.location.pathname.endsWith('/orders')) {
            window.location.href = '/login.html?redirect=/orders.html';
            return;
        }
        window.renderCustomerPhoneLookupView();
    }
};

function getCustomerOrdersTargetContainer() {
    return document.getElementById('customer-orders-container') || document.getElementById('customer-drawer-content');
}

window.renderCustomerPhoneLookupView = function (activeTab = 'signin') {
    const container = getCustomerOrdersTargetContainer();
    if (!container) return;

    container.innerHTML = `
        <div class="cust-lookup-box" style="text-align:left;">
            <!-- Tabs -->
            <div style="display:flex; background:rgba(0,0,0,0.5); border:1px solid rgba(255,255,255,0.1); border-radius:12px; padding:3px; margin-bottom:18px; gap:4px;">
                <button type="button" class="cust-auth-tab-btn ${activeTab === 'signin' ? 'active' : ''}" style="flex:1; padding:8px 6px; font-size:12px; font-weight:800; border:none; border-radius:9px; background:${activeTab === 'signin' ? '#f97316' : 'transparent'}; color:#fff; cursor:pointer;" onclick="window.renderCustomerPhoneLookupView('signin')">
                    🔑 Sign In
                </button>
                <button type="button" class="cust-auth-tab-btn ${activeTab === 'register' ? 'active' : ''}" style="flex:1; padding:8px 6px; font-size:12px; font-weight:800; border:none; border-radius:9px; background:${activeTab === 'register' ? '#f97316' : 'transparent'}; color:#fff; cursor:pointer;" onclick="window.renderCustomerPhoneLookupView('register')">
                    📝 Register
                </button>
                <button type="button" class="cust-auth-tab-btn ${activeTab === 'guest' ? 'active' : ''}" style="flex:1; padding:8px 6px; font-size:12px; font-weight:800; border:none; border-radius:9px; background:${activeTab === 'guest' ? '#f97316' : 'transparent'}; color:#fff; cursor:pointer;" onclick="window.renderCustomerPhoneLookupView('guest')">
                    ⚡ Guest Lookup
                </button>
            </div>

            ${activeTab === 'signin' ? `
                <h3 style="font-size: 1.25rem; font-weight: 800; color: #fff; margin-bottom: 4px;">Sign In to Your Account</h3>
                <p style="font-size: 12.5px; color: var(--text-dim, #94a3b8); margin-bottom: 16px; line-height: 1.4;">
                    Log in using your registered <strong>Email or Mobile Number</strong> with your temporary or custom password.
                </p>
                <form onsubmit="window.handleCustomerLoginSubmit(event)">
                    <div style="margin-bottom:12px;">
                        <label style="font-size:11px; font-weight:700; color:#cbd5e1; display:block; margin-bottom:4px;">Email Address or 10-Digit Mobile</label>
                        <input type="text" id="cust-login-identifier" class="form-control" placeholder="e.g. your@email.com or 9876543210" style="width:100%; padding:10px 14px; background:#12131a; border:1.5px solid rgba(255,255,255,0.15); border-radius:10px; color:#fff; font-size:14px;" required autofocus>
                    </div>
                    <div style="margin-bottom:14px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                            <label style="font-size:11px; font-weight:700; color:#cbd5e1; margin:0;">Password (4-Char Temp or Custom)</label>
                            <a href="javascript:void(0)" onclick="window.renderCustomerPhoneLookupView('forgot')" style="font-size:11px; color:#38bdf8; text-decoration:none; font-weight:700;">Forgot Password?</a>
                        </div>
                        <input type="password" id="cust-login-password" class="form-control" placeholder="Enter Password" style="width:100%; padding:10px 14px; background:#12131a; border:1.5px solid rgba(255,255,255,0.15); border-radius:10px; color:#fff; font-size:14px;" required>
                    </div>
                    <button type="submit" id="cust-login-submit-btn" class="cust-lookup-btn" style="width:100%;">Sign In & View Orders</button>
                </form>
            ` : activeTab === 'register' ? `
                <h3 style="font-size: 1.25rem; font-weight: 800; color: #fff; margin-bottom: 4px;">Create Customer Account</h3>
                <p style="font-size: 12.5px; color: var(--text-dim, #94a3b8); margin-bottom: 16px; line-height: 1.4;">
                    Register with your Email & Phone. You will instantly receive a <strong>4-character temporary password</strong> in your email to log in!
                </p>
                <form onsubmit="window.handleCustomerRegisterSubmit(event)">
                    <div style="margin-bottom:10px;">
                        <label style="font-size:11px; font-weight:700; color:#cbd5e1; display:block; margin-bottom:4px;">Full Name *</label>
                        <input type="text" id="cust-reg-name" class="form-control" placeholder="e.g. Rahul Sharma" style="width:100%; padding:9px 12px; background:#12131a; border:1.5px solid rgba(255,255,255,0.15); border-radius:10px; color:#fff; font-size:13.5px;" required autofocus>
                    </div>
                    <div style="margin-bottom:10px;">
                        <label style="font-size:11px; font-weight:700; color:#cbd5e1; display:block; margin-bottom:4px;">10-Digit Mobile Number *</label>
                        <div class="cust-lookup-input-group" style="display:flex; align-items:center; background:#12131a; border:1.5px solid rgba(255,255,255,0.15); border-radius:10px; padding:0 10px;">
                            <span style="color:#f97316; font-weight:800; font-size:13.5px; margin-right:6px;">+91</span>
                            <input type="tel" id="cust-reg-phone" placeholder="9876543210" maxlength="10" pattern="[0-9]{10}" style="width:100%; background:transparent; border:none; color:#fff; font-size:14px; padding:9px 0; outline:none;" required>
                        </div>
                    </div>
                    <div style="margin-bottom:14px;">
                        <label style="font-size:11px; font-weight:700; color:#cbd5e1; display:block; margin-bottom:4px;">Email Address * (For Temp Password & Invoices)</label>
                        <input type="email" id="cust-reg-email" class="form-control" placeholder="e.g. rahul@gmail.com" style="width:100%; padding:9px 12px; background:#12131a; border:1.5px solid rgba(255,255,255,0.15); border-radius:10px; color:#fff; font-size:13.5px;" required>
                    </div>
                    <button type="submit" id="cust-reg-submit-btn" class="cust-lookup-btn" style="width:100%;">Create Account & Get Temp Password</button>
                </form>
            ` : activeTab === 'forgot' ? `
                <h3 style="font-size: 1.25rem; font-weight: 800; color: #fff; margin-bottom: 4px;">Reset Password</h3>
                <p style="font-size: 12.5px; color: var(--text-dim, #94a3b8); margin-bottom: 16px; line-height: 1.4;">
                    Enter your registered Email or Mobile Number. We will generate and email a fresh <strong>4-character temporary password</strong> to you.
                </p>
                <form onsubmit="window.handleCustomerForgotSubmit(event)">
                    <div style="margin-bottom:14px;">
                        <label style="font-size:11px; font-weight:700; color:#cbd5e1; display:block; margin-bottom:4px;">Registered Email or Mobile Number</label>
                        <input type="text" id="cust-forgot-identifier" class="form-control" placeholder="e.g. your@email.com or 9876543210" style="width:100%; padding:10px 14px; background:#12131a; border:1.5px solid rgba(255,255,255,0.15); border-radius:10px; color:#fff; font-size:14px;" required autofocus>
                    </div>
                    <button type="submit" id="cust-forgot-submit-btn" class="cust-lookup-btn" style="width:100%;">Send New 4-Char Password</button>
                    <div style="text-align:center; margin-top:12px;">
                        <a href="javascript:void(0)" onclick="window.renderCustomerPhoneLookupView('signin')" style="font-size:12px; color:#94a3b8; text-decoration:none;">← Back to Sign In</a>
                    </div>
                </form>
            ` : `
                <h3 style="font-size: 1.25rem; font-weight: 800; color: #fff; margin-bottom: 4px;">Guest Mobile Lookup</h3>
                <p style="font-size: 12.5px; color: var(--text-dim, #94a3b8); margin-bottom: 16px; line-height: 1.4;">
                    Enter your 10-digit mobile number to view your past orders, saved delivery address, live status & 1-click reorder without password.
                </p>
                <form onsubmit="window.handleCustomerPhoneSubmit(event)">
                    <div class="cust-lookup-input-group" style="display:flex; align-items:center; background:#12131a; border:1.5px solid rgba(255,255,255,0.15); border-radius:10px; padding:0 10px; margin-bottom:14px;">
                        <span style="color:#f97316; font-weight:800; font-size:14px; margin-right:8px;">+91</span>
                        <input type="tel" id="cust-lookup-phone-input" class="cust-lookup-input" placeholder="Enter Mobile Number" maxlength="10" pattern="[0-9]{10}" style="width:100%; background:transparent; border:none; color:#fff; font-size:15px; padding:10px 0; outline:none;" required autofocus>
                    </div>
                    <button type="submit" class="cust-lookup-btn" style="width:100%;">View My Orders</button>
                </form>
            `}
        </div>
    `;
};

window.handleCustomerLoginSubmit = async function (e) {
    if (e) e.preventDefault();
    const idEl = document.getElementById('cust-login-identifier');
    const passEl = document.getElementById('cust-login-password');
    const btn = document.getElementById('cust-login-submit-btn');
    if (!idEl || !passEl) return;

    if (btn) { btn.disabled = true; btn.textContent = 'Signing in...'; }

    try {
        const apiBase = window.ADMIN_API_BASE_URL || 'http://localhost:5001/api';
        const res = await fetch(`${apiBase}/customer/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                identifier: idEl.value.trim(),
                password: passEl.value.trim()
            })
        });

        const data = await res.json();
        if (res.ok && data.success && data.customer) {
            localStorage.setItem('littiwale_customer_profile', JSON.stringify(data.customer));
            localStorage.setItem('littiwale_customer_phone', data.customer.phone);
            if (typeof window.showToast === 'function') window.showToast(`Welcome back, ${data.customer.name || 'Customer'}! 👋`, 'success');
            window.fetchCustomerOrders(data.customer.phone);
        } else {
            if (typeof window.showToast === 'function') {
                window.showToast(data.error || 'Invalid credentials', 'error');
            } else {
                alert(data.error || 'Invalid credentials');
            }
            if (btn) { btn.disabled = false; btn.textContent = 'Sign In & View Orders'; }
        }
    } catch (err) {
        if (typeof window.showToast === 'function') window.showToast('Login failed. Please check connection.', 'error');
        if (btn) { btn.disabled = false; btn.textContent = 'Sign In & View Orders'; }
    }
};

window.handleCustomerRegisterSubmit = async function (e) {
    if (e) e.preventDefault();
    const nameEl = document.getElementById('cust-reg-name');
    const phoneEl = document.getElementById('cust-reg-phone');
    const emailEl = document.getElementById('cust-reg-email');
    const btn = document.getElementById('cust-reg-submit-btn');
    if (!nameEl || !phoneEl || !emailEl) return;

    if (btn) { btn.disabled = true; btn.textContent = 'Creating Account & Sending Code...'; }

    try {
        const apiBase = window.ADMIN_API_BASE_URL || 'http://localhost:5001/api';
        const res = await fetch(`${apiBase}/customer/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: nameEl.value.trim(),
                phone: phoneEl.value.trim(),
                email: emailEl.value.trim()
            })
        });

        const data = await res.json();
        if (res.ok && data.success && data.customer) {
            localStorage.setItem('littiwale_customer_profile', JSON.stringify(data.customer));
            localStorage.setItem('littiwale_customer_phone', data.customer.phone);
            if (typeof window.showToast === 'function') {
                window.showToast(`🎉 Account Created! 4-character password sent to ${data.customer.email}`, 'success');
            } else {
                alert(`Account Created! 4-character password sent to ${data.customer.email}`);
            }
            window.fetchCustomerOrders(data.customer.phone);
        } else {
            if (typeof window.showToast === 'function') {
                window.showToast(data.error || 'Registration failed', 'error');
            } else {
                alert(data.error || 'Registration failed');
            }
            if (btn) { btn.disabled = false; btn.textContent = 'Create Account & Get Temp Password'; }
        }
    } catch (err) {
        if (typeof window.showToast === 'function') window.showToast('Registration error', 'error');
        if (btn) { btn.disabled = false; btn.textContent = 'Create Account & Get Temp Password'; }
    }
};

window.handleCustomerForgotSubmit = async function (e) {
    if (e) e.preventDefault();
    const idEl = document.getElementById('cust-forgot-identifier');
    const btn = document.getElementById('cust-forgot-submit-btn');
    if (!idEl) return;

    if (btn) { btn.disabled = true; btn.textContent = 'Sending new code...'; }

    try {
        const apiBase = window.ADMIN_API_BASE_URL || 'http://localhost:5001/api';
        const res = await fetch(`${apiBase}/customer/forgot-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier: idEl.value.trim() })
        });

        const data = await res.json();
        if (res.ok && data.success) {
            if (typeof window.showToast === 'function') {
                window.showToast(data.message || 'New temporary password sent to your email!', 'success');
            } else {
                alert(data.message || 'New temporary password sent to your email!');
            }
            window.renderCustomerPhoneLookupView('signin');
        } else {
            if (typeof window.showToast === 'function') {
                window.showToast(data.error || 'Could not reset password', 'error');
            } else {
                alert(data.error || 'Could not reset password');
            }
            if (btn) { btn.disabled = false; btn.textContent = 'Send New 4-Char Password'; }
        }
    } catch (err) {
        if (typeof window.showToast === 'function') window.showToast('Reset failed', 'error');
        if (btn) { btn.disabled = false; btn.textContent = 'Send New 4-Char Password'; }
    }
};

window.logoutCustomer = function () {
    localStorage.removeItem('littiwale_customer_phone');
    localStorage.removeItem('littiwale_customer_profile');
    localStorage.removeItem('littiwale_customer_user');
    localStorage.removeItem('littiwale_customer_token');
    localStorage.removeItem('littiwale_is_guest');
    window.location.href = '/';
};
window.switchCustomerAccount = window.logoutCustomer;

window.openChangePasswordPrompt = function (phone, email) {
    const existing = document.getElementById('custom-pin-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'custom-pin-modal';
    modal.style.cssText = `
        position: fixed; inset: 0; background: rgba(0,0,0,0.85); backdrop-filter: blur(10px);
        display: flex; align-items: center; justify-content: center; z-index: 999999; padding: 20px;
        font-family: 'Poppins', sans-serif; animation: fadeIn 0.25s ease;
    `;

    modal.innerHTML = `
        <div style="background: linear-gradient(135deg, #181924, #0e1017); border: 1.5px solid rgba(245,158,11,0.35); border-radius: 20px; max-width: 420px; width: 100%; padding: 28px 24px; text-align: center; box-shadow: 0 25px 50px rgba(0,0,0,0.8); position: relative;">
            <button type="button" id="btn-close-pin-modal" style="position: absolute; top: 16px; right: 16px; background: rgba(255,255,255,0.08); border: none; color: #94a3b8; width: 32px; height: 32px; border-radius: 50%; cursor: pointer; font-size: 15px;">✕</button>
            <div style="font-size: 40px; margin-bottom: 8px;">🔑</div>
            <h3 style="font-size: 18px; font-weight: 800; color: #fff; margin-bottom: 6px;">Set / Change Quick PIN</h3>
            <p style="font-size: 13px; color: #94a3b8; line-height: 1.5; margin-bottom: 20px;">
                Enter a 4-character PIN (e.g. <code>1234</code>) so you can easily sign in anytime using your mobile number or email.
            </p>
            <div style="margin-bottom: 16px; text-align: left;">
                <label style="font-size: 11px; font-weight: 700; color: #cbd5e1; text-transform: uppercase; display: block; margin-bottom: 6px;">New 4-Digit PIN *</label>
                <input type="password" id="modal-new-pin" maxlength="8" placeholder="Enter PIN (e.g. 1234)" style="width: 100%; padding: 12px 14px; background: #12131a; border: 1.5px solid rgba(245,158,11,0.3); border-radius: 10px; color: #fff; font-family: 'Poppins',sans-serif; font-size: 16px; text-align: center; letter-spacing: 4px; outline: none; box-sizing: border-box;">
            </div>
            <div id="modal-pin-err" style="color: #ef4444; font-size: 12px; min-height: 18px; margin-bottom: 14px;"></div>
            <button type="button" id="btn-submit-new-pin" style="background: linear-gradient(135deg, #f59e0b, #d97706); color: #000; font-family: 'Poppins', sans-serif; font-weight: 800; font-size: 14px; border: none; padding: 12px 24px; border-radius: 10px; cursor: pointer; width: 100%; box-shadow: 0 6px 20px rgba(245,158,11,0.4);">
                💾 Save PIN
            </button>
        </div>
    `;

    document.body.appendChild(modal);
    const pinInput = document.getElementById('modal-new-pin');
    if (pinInput) pinInput.focus();

    document.getElementById('btn-close-pin-modal').addEventListener('click', () => modal.remove());

    document.getElementById('btn-submit-new-pin').addEventListener('click', async () => {
        const pin = pinInput?.value?.trim();
        const errEl = document.getElementById('modal-pin-err');
        const submitBtn = document.getElementById('btn-submit-new-pin');
        if (!pin || pin.length < 3) {
            if (errEl) errEl.textContent = 'PIN must be at least 3 characters';
            return;
        }

        if (errEl) errEl.textContent = '';
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Saving PIN...'; }

        try {
            const apiBase = window.ADMIN_API_BASE_URL || 'https://admin.littiwale.co.in/api';
            const res = await fetch(`${apiBase}/customer/change-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone, email, newPassword: pin })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                modal.remove();
                if (typeof window.showToast === 'function') window.showToast('✅ 4-Digit PIN updated successfully!', 'success');
                else if (typeof window.showAlert === 'function') window.showAlert('Your 4-Digit PIN has been saved successfully!', { title: 'PIN Updated', icon: '🔑', type: 'success' });
            } else {
                if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = '💾 Save PIN'; }
                if (errEl) errEl.textContent = data.error || 'Could not update PIN';
            }
        } catch (e) {
            if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = '💾 Save PIN'; }
            if (errEl) errEl.textContent = 'Connection error. Please try again.';
        }
    });
};

window.openAddPhonePrompt = function (email) {
    const existing = document.getElementById('custom-phone-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'custom-phone-modal';
    modal.style.cssText = `
        position: fixed; inset: 0; background: rgba(0,0,0,0.85); backdrop-filter: blur(10px);
        display: flex; align-items: center; justify-content: center; z-index: 999999; padding: 20px;
        font-family: 'Poppins', sans-serif; animation: fadeIn 0.25s ease;
    `;

    modal.innerHTML = `
        <div style="background: linear-gradient(135deg, #181924, #0e1017); border: 1.5px solid rgba(56,189,248,0.35); border-radius: 20px; max-width: 420px; width: 100%; padding: 28px 24px; text-align: center; box-shadow: 0 25px 50px rgba(0,0,0,0.8); position: relative;">
            <button type="button" id="btn-close-phone-modal" style="position: absolute; top: 16px; right: 16px; background: rgba(255,255,255,0.08); border: none; color: #94a3b8; width: 32px; height: 32px; border-radius: 50%; cursor: pointer; font-size: 15px;">✕</button>
            <div style="font-size: 40px; margin-bottom: 8px;">📱</div>
            <h3 style="font-size: 18px; font-weight: 800; color: #fff; margin-bottom: 6px;">Link Mobile Number</h3>
            <p style="font-size: 13px; color: #94a3b8; line-height: 1.5; margin-bottom: 20px;">
                Link your 10-digit mobile number for 1-tap WhatsApp order updates and instant reordering.
            </p>
            <div style="margin-bottom: 16px; text-align: left;">
                <label style="font-size: 11px; font-weight: 700; color: #cbd5e1; text-transform: uppercase; display: block; margin-bottom: 6px;">10-Digit Mobile Number *</label>
                <div style="display: flex; align-items: center; background: #12131a; border: 1.5px solid rgba(56,189,248,0.3); border-radius: 10px; padding: 0 12px;">
                    <span style="color: #f97316; font-weight: 800; font-size: 14px; margin-right: 8px;">+91</span>
                    <input type="tel" id="modal-new-phone" maxlength="10" placeholder="9876543210" style="width: 100%; padding: 12px 0; background: transparent; border: none; color: #fff; font-family: 'Poppins',sans-serif; font-size: 15px; outline: none;">
                </div>
            </div>
            <div id="modal-phone-err" style="color: #ef4444; font-size: 12px; min-height: 18px; margin-bottom: 14px;"></div>
            <button type="button" id="btn-submit-new-phone" style="background: linear-gradient(135deg, #0284c7, #0369a1); color: #fff; font-family: 'Poppins', sans-serif; font-weight: 800; font-size: 14px; border: none; padding: 12px 24px; border-radius: 10px; cursor: pointer; width: 100%; box-shadow: 0 6px 20px rgba(2,132,199,0.4);">
                🔗 Link Mobile Number
            </button>
        </div>
    `;

    document.body.appendChild(modal);
    const phoneInput = document.getElementById('modal-new-phone');
    if (phoneInput) phoneInput.focus();

    document.getElementById('btn-close-phone-modal').addEventListener('click', () => modal.remove());

    document.getElementById('btn-submit-new-phone').addEventListener('click', async () => {
        const phoneVal = phoneInput?.value?.replace(/\D/g, '').slice(-10);
        const errEl = document.getElementById('modal-phone-err');
        const submitBtn = document.getElementById('btn-submit-new-phone');
        if (!phoneVal || phoneVal.length !== 10) {
            if (errEl) errEl.textContent = 'Please enter a valid 10-digit mobile number';
            return;
        }

        if (errEl) errEl.textContent = '';
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Linking...'; }

        try {
            const apiBase = window.ADMIN_API_BASE_URL || 'https://admin.littiwale.co.in/api';
            const res = await fetch(`${apiBase}/customer/update-profile`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, phone: phoneVal })
            });
            const data = await res.json();
            if (res.ok && data.success && data.customer) {
                localStorage.setItem('littiwale_customer_profile', JSON.stringify(data.customer));
                localStorage.setItem('littiwale_customer_phone', data.customer.phone);
                modal.remove();
                if (typeof window.showToast === 'function') window.showToast('✅ Mobile number linked successfully!', 'success');
                window.renderCustomerOrdersUI();
            } else {
                if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = '🔗 Link Mobile Number'; }
                if (errEl) errEl.textContent = data.error || 'Could not link mobile number';
            }
        } catch (e) {
            if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = '🔗 Link Mobile Number'; }
            if (errEl) errEl.textContent = 'Connection error. Please try again.';
        }
    });
};

window.handleCustomerPhoneSubmit = function (e) {
    if (e) e.preventDefault();
    const input = document.getElementById('cust-lookup-phone-input');
    if (!input) return;
    const phone = input.value.replace(/\D/g, '');
    if (phone.length !== 10) {
        if (typeof window.showAlert === 'function') {
            window.showAlert('Please enter a valid 10-digit mobile number', { type: 'warning', title: 'Invalid Mobile' });
        } else {
            alert('Please enter a valid 10-digit mobile number');
        }
        return;
    }
    localStorage.setItem('littiwale_customer_phone', phone);
    window.fetchCustomerOrders(phone);
};

window.switchProfileTab = function (tabName) {
    const ordersSec = document.getElementById('cust-sec-orders');
    const addressSec = document.getElementById('cust-sec-address');
    const securitySec = document.getElementById('cust-sec-security');

    const tabOrders = document.getElementById('cust-tab-orders');
    const tabAddress = document.getElementById('cust-tab-address');
    const tabSecurity = document.getElementById('cust-tab-security');

    if (ordersSec) ordersSec.style.display = tabName === 'orders' ? 'block' : 'none';
    if (addressSec) addressSec.style.display = tabName === 'address' ? 'block' : 'none';
    if (securitySec) securitySec.style.display = tabName === 'security' ? 'block' : 'none';

    if (tabOrders) tabOrders.style.background = tabName === 'orders' ? '#f59e0b' : 'transparent';
    if (tabOrders) tabOrders.style.color = tabName === 'orders' ? '#000' : '#cbd5e1';

    if (tabAddress) tabAddress.style.background = tabName === 'address' ? '#f59e0b' : 'transparent';
    if (tabAddress) tabAddress.style.color = tabName === 'address' ? '#000' : '#cbd5e1';

    if (tabSecurity) tabSecurity.style.background = tabName === 'security' ? '#f59e0b' : 'transparent';
    if (tabSecurity) tabSecurity.style.color = tabName === 'security' ? '#000' : '#cbd5e1';
};

window.fetchCustomerOrders = async function (identifier) {
    const container = getCustomerOrdersTargetContainer();
    if (!container) return;

    container.innerHTML = `
        <div style="text-align:center; padding: 50px 20px; color: #94a3b8; font-family:'Poppins',sans-serif;">
            <div class="spinner" style="margin: 0 auto 16px; width: 38px; height: 38px; border:3px solid rgba(255,255,255,0.1); border-top-color: #f59e0b; border-radius:50%; animation:spin 0.8s linear infinite;"></div>
            <div style="font-size: 15px; font-weight: 700; color: #fff;">Loading your profile & orders...</div>
            <div style="font-size: 12px; margin-top: 4px; color: #64748b;">${identifier}</div>
        </div>
    `;

    try {
        const apiBase = window.ADMIN_API_BASE_URL || 'https://admin.littiwale.co.in/api';
        const res = await fetch(`${apiBase}/orders/customer/${encodeURIComponent(identifier)}`);
        const data = await res.json();

        let orders = [];
        let customer = null;
        if (Array.isArray(data)) {
            orders = data;
        } else if (data && data.orders) {
            orders = data.orders;
            customer = data.customer;
        }

        window.cachedCustomerOrders = orders;

        const storedProfile = JSON.parse(localStorage.getItem('littiwale_customer_profile') || localStorage.getItem('littiwale_customer_user') || '{}');
        const finalCustomer = { ...storedProfile, ...(customer || {}) };

        if (finalCustomer && (finalCustomer.phone || finalCustomer.email)) {
            localStorage.setItem('littiwale_customer_profile', JSON.stringify(finalCustomer));
            autoFillCheckoutFromSavedProfile(finalCustomer);
        }

        const custName = finalCustomer?.name || 'Customer';
        const custEmail = finalCustomer?.email || '';
        const rawPhone = finalCustomer?.phone || (identifier && !identifier.includes('@') ? identifier : '');
        const custPhone = (rawPhone && rawPhone !== 'null' && rawPhone !== 'undefined') ? rawPhone.replace(/\D/g, '').slice(-10) : '';
        const avatarUrl = finalCustomer?.avatarUrl || '';
        const initial = custName.charAt(0).toUpperCase() || 'L';

        // Multi-address resolution
        let addressesList = Array.isArray(finalCustomer?.addresses) ? [...finalCustomer.addresses] : [];
        if (addressesList.length === 0 && finalCustomer?.address && typeof finalCustomer.address === 'string' && !finalCustomer.address.toLowerCase().includes('self pickup')) {
            addressesList.push({
                id: 'addr_primary',
                label: 'Home',
                name: custName,
                phone: custPhone,
                address: finalCustomer.address,
                landmark: finalCustomer.landmark || '',
                latitude: finalCustomer.latitude || null,
                longitude: finalCustomer.longitude || null,
                isDefault: true
            });
        }
        window.cachedCustomerProfileData = finalCustomer;
        window.cachedCustomerAddresses = addressesList;
        const defAddr = addressesList.find(a => a.isDefault) || addressesList[0] || null;
        const address = defAddr?.address || '';
        const landmark = defAddr?.landmark || finalCustomer?.landmark || '';

        // Active Order in progress check
        const activeOrder = orders.find(o => o.status === 'pending' || o.status === 'accepted' || o.status === 'confirmed' || o.status === 'dispatched');

        let liveOrderHtml = '';
        if (activeOrder) {
            const activeTrackId = activeOrder.orderId || activeOrder._id || activeOrder.id || '';
            const shortId = activeTrackId ? String(activeTrackId).slice(-6).toUpperCase() : 'LW';
            const statusLabel = activeOrder.status === 'dispatched' ? 'Out for Delivery' : (activeOrder.status === 'accepted' || activeOrder.status === 'confirmed' ? 'Preparing in Kitchen' : 'Order Placed (Pending)');
            liveOrderHtml = `
                <div class="cust-live-order-banner" style="background:linear-gradient(135deg, rgba(245,158,11,0.2), rgba(217,119,6,0.08)); border:1.5px solid #f59e0b; border-radius:16px; padding:16px; margin-bottom:18px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                    <div class="cust-live-order-left" style="display:flex; align-items:center; gap:12px;">
                        <div class="cust-live-order-icon" style="font-size:28px;">🛵</div>
                        <div>
                            <div class="cust-live-order-title" style="font-weight:800; font-size:14.5px; color:#fff;">Live Order: #${shortId}</div>
                            <div class="cust-live-order-sub" style="font-size:12px; color:#f59e0b; font-weight:700;">${statusLabel}</div>
                        </div>
                    </div>
                    <a href="track.html?id=${activeTrackId}" class="cust-live-order-btn" style="background:#f59e0b; color:#000; font-family:'Poppins',sans-serif; font-size:12.5px; font-weight:800; padding:9px 16px; border-radius:8px; text-decoration:none; box-shadow:0 4px 15px rgba(245,158,11,0.35);">Track Live Status →</a>
                </div>
            `;
        }

        let ordersListHtml = '';
        if (orders.length === 0) {
            ordersListHtml = `
                <div class="cust-lookup-box" style="text-align:center; padding:36px 20px; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.06); border-radius:16px;">
                    <div style="font-size:42px; margin-bottom:12px;">🍲</div>
                    <h4 style="font-size: 1.15rem; font-weight: 800; color: #fff; margin-bottom: 6px;">No Past Orders Yet</h4>
                    <p style="font-size: 13px; color: #94a3b8; margin-bottom: 22px; max-width: 400px; margin-left:auto; margin-right:auto; line-height:1.5;">
                        Ready for authentic Taste of Desi Swag? Explore our chef-special Littis, Combos, and Thalis.
                    </p>
                    <a href="/menu" class="cust-lookup-btn" style="text-decoration:none; display:inline-block; padding:12px 28px; border-radius:10px; background:#f59e0b; color:#000; font-weight:800; font-family:'Poppins',sans-serif; box-shadow:0 6px 20px rgba(245,158,11,0.4);">Explore Menu & Order Now</a>
                </div>
            `;
        } else {
            ordersListHtml = orders.map(ord => {
                const trackId = ord.orderId || ord._id || ord.id || '';
                const shortId = trackId ? String(trackId).slice(-6).toUpperCase() : 'LW-ORD';
                const dateStr = ord.createdAt ? new Date(ord.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recent';
                const total = ord.finalTotal || ord.subtotal || 0;
                const itemsStr = (ord.items || []).map(i => `${i.quantity}x ${window.escapeOrderItemName(i.name)}`).join(', ');
                const rawStatus = (ord.status || 'pending').toLowerCase();
                const isLive = rawStatus === 'pending' || rawStatus === 'accepted' || rawStatus === 'confirmed' || rawStatus === 'dispatched';
                const statusColor = rawStatus === 'delivered' ? '#22c55e' : (rawStatus === 'cancelled' ? '#ef4444' : '#f59e0b');
                const statusText = rawStatus.toUpperCase();

                let actionButtons = '';
                if (isLive) {
                    actionButtons = `
                        <a href="track.html?id=${trackId}" class="cust-live-order-btn" style="padding:8px 16px; font-size:12px; font-weight:800; border-radius:8px; text-decoration:none; background:#f59e0b; color:#000;">
                            <span>📍 Track Order →</span>
                        </a>
                    `;
                } else {
                    actionButtons = `
                        <button type="button" class="cust-view-order-btn" onclick="window.viewPastOrderDetails('${ord._id}')" title="View Order Details & Bill" style="padding:7px 14px; font-size:12px; font-weight:700; border-radius:8px; border:1px solid rgba(255,255,255,0.15); background:transparent; color:#fff; cursor:pointer;">
                            <span>👁️ View Details</span>
                        </button>
                        <button type="button" class="cust-reorder-btn" onclick="window.reorderPastOrder('${ord._id}')" title="Add all items to cart" style="padding:7px 14px; font-size:12px; font-weight:800; border-radius:8px; border:none; background:#f59e0b; color:#000; cursor:pointer;">
                            <span>Reorder</span>
                        </button>
                    `;
                }

                return `
                    <div class="cust-past-order-card" style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:16px; padding:16px; margin-bottom:14px;">
                        <div class="cust-order-top-row" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                            <span class="cust-order-id" style="font-weight:900; font-family:monospace; color:#f59e0b; font-size:15px;">#${shortId}</span>
                            <span style="font-size:11px; font-weight:800; color:${statusColor}; background:rgba(255,255,255,0.06); padding:3px 10px; border-radius:12px;">${statusText}</span>
                        </div>
                        <div class="cust-order-date" style="font-size:12px; color:#94a3b8; margin-bottom:8px;">${dateStr}</div>
                        <div class="cust-order-items" style="font-size:13.5px; color:#e2e8f0; margin-bottom:12px; line-height:1.4;">${itemsStr}</div>
                        <div class="cust-order-footer-row" style="display:flex; justify-content:space-between; align-items:center; border-top:1px dashed rgba(255,255,255,0.08); padding-top:10px;">
                            <span class="cust-order-total" style="font-size:16px; font-weight:900; color:#fbbf24;">₹${total}</span>
                            <div style="display:flex; gap:8px; align-items:center;">
                                ${actionButtons}
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        container.innerHTML = `
            <div style="font-family:'Poppins', sans-serif;">
                <!-- Luxury Profile Header Card -->
                <div class="cust-profile-header-card" style="background:linear-gradient(135deg, rgba(245,158,11,0.14) 0%, rgba(18,19,26,0.95) 100%); border:1px solid rgba(245,158,11,0.3); border-radius:20px; padding:22px; margin-bottom:18px; display:flex; justify-content:space-between; align-items:center; gap:16px; flex-wrap:wrap; box-shadow:0 10px 30px rgba(0,0,0,0.5);">
                    <div style="display:flex; align-items:center; gap:16px;">
                        ${avatarUrl ? `
                            <img src="${avatarUrl}" alt="${custName}" style="width:58px; height:58px; border-radius:50%; border:2px solid #f59e0b; object-fit:cover; box-shadow:0 0 20px rgba(245,158,11,0.4);">
                        ` : `
                            <div style="width:58px; height:58px; border-radius:50%; background:linear-gradient(135deg, #f59e0b, #d97706); color:#000; font-weight:900; font-size:24px; display:flex; align-items:center; justify-content:center; box-shadow:0 0 20px rgba(245,158,11,0.4);">
                                ${initial}
                            </div>
                        `}
                        <div>
                            <div style="font-size:18px; font-weight:800; color:#fff; display:flex; align-items:center; gap:8px;">
                                <span>${custName}</span>
                                <span style="font-size:10.5px; background:rgba(34,197,94,0.18); color:#22c55e; border:1px solid rgba(34,197,94,0.35); padding:2px 8px; border-radius:12px; font-weight:700;">✓ Verified</span>
                            </div>
                            <div style="font-size:13px; color:#cbd5e1; margin-top:2px;">
                                ${custEmail ? `📧 ${custEmail}` : ''}
                            </div>
                            <div style="font-size:12.5px; color:#f59e0b; font-weight:700; margin-top:4px; display:flex; align-items:center; gap:8px;">
                                ${custPhone ? `📱 +91 ${custPhone}` : `<button type="button" onclick="window.openAddPhonePrompt('${custEmail}')" style="background:rgba(245,158,11,0.18); border:1px dashed #f59e0b; color:#fbbf24; padding:3px 10px; border-radius:6px; font-size:11.5px; cursor:pointer; font-weight:700;">+ Link Mobile Number</button>`}
                            </div>
                        </div>
                    </div>
                    <div>
                        <button type="button" onclick="window.logoutCustomer()" title="Logout" style="background:rgba(239,68,68,0.15); border:1px solid #ef4444; color:#ef4444; font-size:12.5px; font-weight:800; padding:8px 16px; border-radius:10px; cursor:pointer; transition:all 0.2s ease;">
                            🚪 Sign Out
                        </button>
                    </div>
                </div>

                <!-- 3 Modern Navigation Tabs -->
                <div style="display:flex; background:rgba(0,0,0,0.5); border:1px solid rgba(255,255,255,0.08); border-radius:12px; padding:4px; margin-bottom:20px; gap:6px;">
                    <button type="button" id="cust-tab-orders" onclick="window.switchProfileTab('orders')" style="flex:1; padding:10px; font-size:13px; font-weight:800; border:none; border-radius:8px; background:#f59e0b; color:#000; cursor:pointer; transition:all 0.2s ease; box-shadow:0 4px 15px rgba(245,158,11,0.35);">
                        📦 My Orders (${orders.length})
                    </button>
                    <button type="button" id="cust-tab-address" onclick="window.switchProfileTab('address')" style="flex:1; padding:10px; font-size:13px; font-weight:800; border:none; border-radius:8px; background:transparent; color:#cbd5e1; cursor:pointer; transition:all 0.2s ease;">
                        📍 Saved Addresses (${addressesList.length})
                    </button>
                    <button type="button" id="cust-tab-security" onclick="window.switchProfileTab('security')" style="flex:1; padding:10px; font-size:13px; font-weight:800; border:none; border-radius:8px; background:transparent; color:#cbd5e1; cursor:pointer; transition:all 0.2s ease;">
                        🔒 Security & PIN
                    </button>
                </div>

                <!-- SECTION 1: MY ORDERS -->
                <div id="cust-sec-orders">
                    ${liveOrderHtml}
                    ${ordersListHtml}
                </div>

                <!-- SECTION 2: MULTI-ADDRESS BOOK WITH GPS LIVE LOCATION -->
                <div id="cust-sec-address" style="display:none;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:14px;">
                        <div>
                            <h4 style="margin:0; font-size:15px; font-weight:800; color:#fff;">📍 Your Saved Delivery Addresses</h4>
                            <div style="font-size:12px; color:#94a3b8; margin-top:2px;">Add Home, Office, or multiple Barbil addresses for 1-tap checkout</div>
                        </div>
                        <button type="button" onclick="window.openNewCustomerAddressForm()" style="background:linear-gradient(135deg, #f59e0b, #d97706); color:#000; border:none; padding:8px 14px; border-radius:9px; font-size:12.5px; font-weight:800; cursor:pointer; font-family:'Poppins',sans-serif; box-shadow:0 4px 14px rgba(245,158,11,0.3);">
                            ➕ Add New Address
                        </button>
                    </div>

                    ${addressesList.length > 0 ? `
                        <div style="display:flex; flex-direction:column; gap:12px; margin-bottom:18px;">
                            ${addressesList.map(addrItem => {
            const lbl = addrItem.label || 'Saved';
            const lblIcon = lbl.toLowerCase().includes('home') ? '🏠' : (lbl.toLowerCase().includes('office') || lbl.toLowerCase().includes('work') ? '🏢' : '📍');
            const isDef = Boolean(addrItem.isDefault);
            const safeAddrId = String(addrItem.id || '').replace(/'/g, "\\'");
            return `
                                    <div style="background:rgba(255,255,255,0.03); border:1px solid ${isDef ? 'rgba(245,158,11,0.45)' : 'rgba(255,255,255,0.1)'}; border-radius:14px; padding:16px;">
                                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
                                            <div style="display:flex; align-items:center; gap:8px;">
                                                <span style="background:rgba(245,158,11,0.14); color:#fbbf24; border:1px solid rgba(245,158,11,0.3); font-size:11.5px; font-weight:800; padding:3px 10px; border-radius:20px;">${lblIcon} ${window.escapeOrderItemName(lbl)}</span>
                                                ${isDef ? '<span style="background:rgba(34,197,94,0.16); color:#4ade80; border:1px solid rgba(34,197,94,0.35); font-size:11px; font-weight:800; padding:2px 8px; border-radius:12px;">✓ Default</span>' : ''}
                                            </div>
                                            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                                ${!isDef ? `<button type="button" onclick="window.setCustomerDefaultAddress('${safeAddrId}')" style="background:rgba(34,197,94,0.14); border:1px solid rgba(34,197,94,0.35); color:#4ade80; font-size:11.5px; font-weight:700; padding:4px 10px; border-radius:6px; cursor:pointer;">Set Default</button>` : ''}
                                                <button type="button" onclick="window.editCustomerAddress('${safeAddrId}')" style="background:rgba(245,158,11,0.15); border:1px solid rgba(245,158,11,0.45); color:#f59e0b; font-size:11.5px; font-weight:700; padding:4px 10px; border-radius:6px; cursor:pointer;">✏️ Edit</button>
                                                ${addressesList.length > 1 ? `<button type="button" onclick="window.deleteCustomerAddress('${safeAddrId}')" style="background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.35); color:#f87171; font-size:11.5px; font-weight:700; padding:4px 10px; border-radius:6px; cursor:pointer;">🗑️ Delete</button>` : ''}
                                            </div>
                                        </div>
                                        <div style="font-size:13.5px; color:#ffffff; font-weight:700;">${window.escapeOrderItemName(addrItem.name || custName)} ${(addrItem.phone || custPhone) ? `• 📱 +91 ${window.escapeOrderItemName(addrItem.phone || custPhone)}` : ''}</div>
                                        <div style="font-size:13.5px; color:#cbd5e1; margin-top:4px; line-height:1.45;">${window.escapeOrderItemName(addrItem.address || '')}</div>
                                        ${addrItem.landmark ? `<div style="font-size:12px; color:#94a3b8; margin-top:3px;">📍 Landmark: ${window.escapeOrderItemName(addrItem.landmark)}</div>` : ''}
                                        ${addrItem.latitude && addrItem.longitude ? `
                                            <div style="margin-top:10px; padding:8px 12px; background:rgba(34,197,94,0.08); border:1px solid rgba(34,197,94,0.25); border-radius:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                                                <span style="font-size:11.5px; color:#22c55e; font-weight:700;">📍 GPS Linked (${Number(addrItem.latitude).toFixed(4)}, ${Number(addrItem.longitude).toFixed(4)})</span>
                                                <a href="https://maps.google.com/?q=${addrItem.latitude},${addrItem.longitude}" target="_blank" style="font-size:11.5px; color:#38bdf8; text-decoration:none; font-weight:800;">🗺️ Open in Maps →</a>
                                            </div>
                                        ` : ''}
                                    </div>
                                `;
        }).join('')}
                        </div>
                    ` : ''}

                    <!-- Address Add / Edit Form -->
                    <div id="cust-address-form-box" style="${addressesList.length > 0 ? 'display:none;' : 'display:block;'} background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:16px; padding:20px;">
                        <h4 id="cust-addr-form-heading" style="font-size:14.5px; font-weight:800; color:#f59e0b; margin-bottom:14px;">🏠 Add New Delivery Address</h4>
                        <form onsubmit="window.handleSaveCustomerAddress(event)">
                            <input type="hidden" id="cust-addr-editing-id" value="">
                            <div style="margin-bottom:14px;">
                                <label style="font-size:11px; font-weight:700; color:#cbd5e1; display:block; margin-bottom:6px; text-transform:uppercase;">Address Label</label>
                                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                                    <label style="flex:1; min-width:85px; display:flex; align-items:center; justify-content:center; gap:5px; padding:8px; background:#161822; border:1px solid rgba(255,255,255,0.15); border-radius:8px; font-size:12.5px; color:#fff; cursor:pointer;">
                                        <input type="radio" name="custAddrLabel" value="Home" checked style="accent-color:#f59e0b;"> 🏠 Home
                                    </label>
                                    <label style="flex:1; min-width:85px; display:flex; align-items:center; justify-content:center; gap:5px; padding:8px; background:#161822; border:1px solid rgba(255,255,255,0.15); border-radius:8px; font-size:12.5px; color:#fff; cursor:pointer;">
                                        <input type="radio" name="custAddrLabel" value="Office" style="accent-color:#f59e0b;"> 🏢 Office
                                    </label>
                                    <label style="flex:1; min-width:85px; display:flex; align-items:center; justify-content:center; gap:5px; padding:8px; background:#161822; border:1px solid rgba(255,255,255,0.15); border-radius:8px; font-size:12.5px; color:#fff; cursor:pointer;">
                                        <input type="radio" name="custAddrLabel" value="Other" style="accent-color:#f59e0b;"> 📍 Other
                                    </label>
                                </div>
                            </div>
                            <div style="margin-bottom:14px;">
                                <label style="font-size:11px; font-weight:700; color:#cbd5e1; display:block; margin-bottom:4px; text-transform:uppercase;">Recipient Name *</label>
                                <input type="text" id="cust-addr-name" value="${window.escapeOrderItemName(custName)}" style="width:100%; padding:11px 14px; background:#161822; border:1px solid rgba(255,255,255,0.1); border-radius:8px; color:#fff; font-family:'Poppins',sans-serif; font-size:13.5px;" required>
                            </div>
                            <div style="margin-bottom:14px;">
                                <label style="font-size:11px; font-weight:700; color:#cbd5e1; display:block; margin-bottom:4px; text-transform:uppercase;">Mobile Number * (For Delivery Call)</label>
                                <div style="display:flex; align-items:center; background:#161822; border:1px solid rgba(255,255,255,0.1); border-radius:8px; padding:0 12px;">
                                    <span style="color:#f59e0b; font-weight:800; font-size:13.5px; margin-right:8px;">+91</span>
                                    <input type="tel" id="cust-addr-phone" value="${custPhone || ''}" placeholder="10-digit mobile" maxlength="10" pattern="[0-9]{10}" style="width:100%; background:transparent; border:none; color:#fff; font-family:'Poppins',sans-serif; font-size:13.5px; padding:11px 0; outline:none;" required>
                                </div>
                            </div>
                            <div style="margin-bottom:14px;">
                                <label style="font-size:11px; font-weight:700; color:#cbd5e1; display:block; margin-bottom:4px; text-transform:uppercase;">House / Flat / Street / Area Address *</label>
                                <textarea id="cust-addr-text" rows="2" placeholder="e.g. Flat 302, Royal Residency, Main Road, Barbil" style="width:100%; padding:11px 14px; background:#161822; border:1px solid rgba(255,255,255,0.1); border-radius:8px; color:#fff; font-family:'Poppins',sans-serif; font-size:13.5px; resize:vertical;" required>${window.escapeOrderItemName(address)}</textarea>
                            </div>
                            <div style="margin-bottom:14px;">
                                <label style="font-size:11px; font-weight:700; color:#cbd5e1; display:block; margin-bottom:4px; text-transform:uppercase;">Landmark (Optional)</label>
                                <input type="text" id="cust-addr-landmark" value="${window.escapeOrderItemName(landmark)}" placeholder="e.g. Near Shiv Temple / Behind Petrol Pump" style="width:100%; padding:11px 14px; background:#161822; border:1px solid rgba(255,255,255,0.1); border-radius:8px; color:#fff; font-family:'Poppins',sans-serif; font-size:13.5px;">
                            </div>
                            <label style="display:flex; align-items:center; gap:8px; font-size:12.5px; color:#cbd5e1; margin-bottom:16px; cursor:pointer;">
                                <input type="checkbox" id="cust-addr-make-default" checked style="accent-color:#f59e0b; width:16px; height:16px;">
                                <span>Set as my default delivery address</span>
                            </label>

                            <!-- 📍 GPS LIVE LOCATION CAPTURE BUTTON -->
                            <div style="margin-bottom:18px; background:#12131a; border:1px dashed rgba(245,158,11,0.4); border-radius:12px; padding:14px; text-align:center;">
                                <button type="button" id="btn-fetch-gps" onclick="window.fetchLiveGPSLocation()" style="background:rgba(245,158,11,0.18); border:1px solid #f59e0b; color:#fbbf24; font-family:'Poppins',sans-serif; font-weight:800; font-size:13px; padding:9px 18px; border-radius:8px; cursor:pointer; display:inline-flex; align-items:center; gap:8px;">
                                    <span>📍 Use My Current GPS Location</span>
                                </button>
                                <input type="hidden" id="cust-addr-lat" value="${finalCustomer?.latitude || ''}">
                                <input type="hidden" id="cust-addr-lng" value="${finalCustomer?.longitude || ''}">
                                <div id="gps-status-msg" style="font-size:12px; color:#94a3b8; margin-top:8px;">
                                    ${finalCustomer?.latitude ? `✅ GPS Coordinates saved (${Number(finalCustomer.latitude).toFixed(4)}, ${Number(finalCustomer.longitude).toFixed(4)})` : 'Click above to link your exact live pin for fast delivery!'}
                                </div>
                            </div>

                            <div style="display:flex; gap:10px;">
                                <button type="submit" id="btn-save-address" style="flex:1; background:#f59e0b; color:#000; font-family:'Poppins',sans-serif; font-weight:800; font-size:14px; border:none; padding:13px; border-radius:8px; cursor:pointer; text-transform:uppercase; letter-spacing:0.5px; box-shadow:0 6px 20px rgba(245,158,11,0.35);">
                                    💾 Save Address
                                </button>
                                ${addressesList.length > 0 ? `<button type="button" onclick="window.toggleAddressEditForm(false)" style="background:transparent; border:1px solid rgba(255,255,255,0.2); color:#cbd5e1; font-family:'Poppins',sans-serif; font-size:13px; padding:0 16px; border-radius:8px; cursor:pointer;">Cancel</button>` : ''}
                            </div>
                        </form>
                    </div>
                </div>

                <!-- SECTION 3: SECURITY & PIN -->
                <div id="cust-sec-security" style="display:none;">
                    <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:16px; padding:20px;">
                        <h4 style="font-size:14.5px; font-weight:800; color:#f59e0b; margin-bottom:6px;">🔑 Quick 4-Digit Login PIN</h4>
                        <p style="font-size:13px; color:#94a3b8; margin-bottom:16px; line-height:1.5;">
                            Set a quick 4-character PIN or permanent password so you can instantly log in from any device using just your Mobile Number!
                        </p>
                        <button type="button" onclick="window.openChangePasswordPrompt('${custPhone || ''}', '${custEmail}')" style="background:#f59e0b; color:#000; font-family:'Poppins',sans-serif; font-weight:800; border:none; padding:11px 22px; border-radius:8px; cursor:pointer; font-size:13.5px; box-shadow:0 6px 20px rgba(245,158,11,0.35);">
                            ✨ Set / Change Quick PIN
                        </button>
                    </div>
                </div>
            </div>
        `;

    } catch (err) {
        console.error(err);
        container.innerHTML = `
            <div class="cust-lookup-box" style="text-align:center; padding:30px 20px; font-family:'Poppins',sans-serif;">
                <div style="font-size:36px; margin-bottom:10px;">⚠️</div>
                <h4 style="font-size:1.1rem; color:#fff; margin-bottom:6px; font-weight:800;">Could Not Load Orders</h4>
                <p style="font-size:12.5px; color:#94a3b8; margin-bottom:18px;">Please check your connection or sign out to reset session.</p>
                <div style="display:flex; gap:10px; justify-content:center;">
                    <button type="button" class="cust-lookup-btn" onclick="window.fetchCustomerOrders('${identifier}')" style="background:#f59e0b; color:#000; font-weight:800; padding:10px 20px; border-radius:8px; border:none; cursor:pointer;">🔄 Retry</button>
                    <button type="button" onclick="window.logoutCustomer()" style="background:rgba(239,68,68,0.15); border:1px solid #ef4444; color:#ef4444; font-weight:800; padding:10px 20px; border-radius:8px; cursor:pointer;">🚪 Sign Out</button>
                </div>
            </div>
        `;
    }
};

window.toggleAddressEditForm = function (forceShow) {
    const box = document.getElementById('cust-address-form-box');
    if (box) {
        if (typeof forceShow === 'boolean') {
            box.style.display = forceShow ? 'block' : 'none';
        } else {
            box.style.display = box.style.display === 'none' ? 'block' : 'none';
        }
    }
};

window.openNewCustomerAddressForm = function () {
    const profile = window.cachedCustomerProfileData || {};
    const editIdEl = document.getElementById('cust-addr-editing-id');
    const headingEl = document.getElementById('cust-addr-form-heading');
    const textEl = document.getElementById('cust-addr-text');
    const landEl = document.getElementById('cust-addr-landmark');
    const nameEl = document.getElementById('cust-addr-name');
    const phoneEl = document.getElementById('cust-addr-phone');
    const latEl = document.getElementById('cust-addr-lat');
    const lngEl = document.getElementById('cust-addr-lng');
    const defChk = document.getElementById('cust-addr-make-default');
    const gpsMsg = document.getElementById('gps-status-msg');

    if (editIdEl) editIdEl.value = '';
    if (headingEl) headingEl.textContent = '➕ Add New Delivery Address';
    if (nameEl && !nameEl.value.trim()) nameEl.value = profile.name || '';
    if (phoneEl && !phoneEl.value.trim()) phoneEl.value = profile.phone || '';
    if (textEl) textEl.value = '';
    if (landEl) landEl.value = '';
    if (latEl) latEl.value = '';
    if (lngEl) lngEl.value = '';
    if (defChk) defChk.checked = (window.cachedCustomerAddresses || []).length === 0;
    if (gpsMsg) {
        gpsMsg.textContent = 'Click above to link your exact live pin for fast delivery!';
        gpsMsg.style.color = '#94a3b8';
    }
    const homeRadio = document.querySelector('input[name="custAddrLabel"][value="Home"]');
    if (homeRadio) homeRadio.checked = true;

    window.toggleAddressEditForm(true);
    document.getElementById('cust-address-form-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    textEl?.focus();
};

window.editCustomerAddress = function (addrId) {
    const list = window.cachedCustomerAddresses || [];
    const target = list.find(a => a.id === addrId);
    if (!target) return;

    const editIdEl = document.getElementById('cust-addr-editing-id');
    const headingEl = document.getElementById('cust-addr-form-heading');
    const textEl = document.getElementById('cust-addr-text');
    const landEl = document.getElementById('cust-addr-landmark');
    const nameEl = document.getElementById('cust-addr-name');
    const phoneEl = document.getElementById('cust-addr-phone');
    const latEl = document.getElementById('cust-addr-lat');
    const lngEl = document.getElementById('cust-addr-lng');
    const defChk = document.getElementById('cust-addr-make-default');
    const gpsMsg = document.getElementById('gps-status-msg');

    if (editIdEl) editIdEl.value = target.id;
    if (headingEl) headingEl.textContent = `✏️ Edit ${target.label || 'Saved'} Address`;
    if (nameEl && target.name) nameEl.value = target.name;
    if (phoneEl && target.phone) phoneEl.value = target.phone;
    if (textEl) textEl.value = target.address || '';
    if (landEl) landEl.value = target.landmark || '';
    if (latEl) latEl.value = target.latitude || '';
    if (lngEl) lngEl.value = target.longitude || '';
    if (defChk) defChk.checked = Boolean(target.isDefault);
    if (gpsMsg) {
        gpsMsg.textContent = target.latitude
            ? `✅ GPS Coordinates saved (${Number(target.latitude).toFixed(4)}, ${Number(target.longitude).toFixed(4)})`
            : 'Click above to link your exact live pin for fast delivery!';
        gpsMsg.style.color = target.latitude ? '#22c55e' : '#94a3b8';
    }

    const lblVal = ['Home', 'Office', 'Other'].find(l => l.toLowerCase() === String(target.label || '').toLowerCase()) || 'Other';
    const lblRadio = document.querySelector(`input[name="custAddrLabel"][value="${lblVal}"]`);
    if (lblRadio) lblRadio.checked = true;

    window.toggleAddressEditForm(true);
    document.getElementById('cust-address-form-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

window.setCustomerDefaultAddress = async function (addrId) {
    const storedProfile = (() => { try { return JSON.parse(localStorage.getItem('littiwale_customer_profile') || localStorage.getItem('littiwale_customer_user') || '{}'); } catch (e) { return {}; } })();
    const cleanPhone = String(storedProfile.phone || localStorage.getItem('littiwale_customer_phone') || '').replace(/\D/g, '').slice(-10);
    const email = storedProfile.email || '';
    const list = (window.cachedCustomerAddresses || []).map(a => ({ ...a, isDefault: a.id === addrId }));
    const picked = list.find(a => a.id === addrId);
    const apiBase = window.ADMIN_API_BASE_URL || 'https://admin.littiwale.co.in/api';

    try {
        const res = await fetch(`${apiBase}/customer/update-profile`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id: storedProfile.id,
                email,
                phone: cleanPhone,
                addresses: list
            })
        });
        const data = await res.json();
        if (res.ok && data.success && data.customer) {
            const updated = {
                ...storedProfile,
                ...data.customer,
                address: picked?.address || storedProfile.address || '',
                landmark: picked?.landmark || ''
            };
            localStorage.setItem('littiwale_customer_profile', JSON.stringify(updated));
            localStorage.setItem('littiwale_customer_user', JSON.stringify(updated));
            if (typeof window.showToast === 'function') window.showToast('✅ Default delivery address updated!', 'success');
            window.renderCustomerOrdersUI();
            window.switchProfileTab('address');
        }
    } catch (err) {
        if (typeof window.showAlert === 'function') window.showAlert('Could not update default address. Please try again.', { type: 'error' });
    }
};

window.deleteCustomerAddress = async function (addrId) {
    const confirmed = typeof window.showConfirm === 'function'
        ? await window.showConfirm('Delete this saved delivery address?', { title: 'Remove Address', icon: '🗑️', okText: 'Delete', cancelText: 'Cancel', type: 'danger' })
        : confirm('Delete this saved delivery address?');
    if (!confirmed) return;

    const storedProfile = (() => { try { return JSON.parse(localStorage.getItem('littiwale_customer_profile') || localStorage.getItem('littiwale_customer_user') || '{}'); } catch (e) { return {}; } })();
    const cleanPhone = String(storedProfile.phone || localStorage.getItem('littiwale_customer_phone') || '').replace(/\D/g, '').slice(-10);
    const email = storedProfile.email || '';
    let nextList = (window.cachedCustomerAddresses || []).filter(a => a.id !== addrId);
    if (nextList.length > 0 && !nextList.some(a => a.isDefault)) {
        nextList[0] = { ...nextList[0], isDefault: true };
    }
    const defItem = nextList.find(a => a.isDefault) || nextList[0] || null;
    const apiBase = window.ADMIN_API_BASE_URL || 'https://admin.littiwale.co.in/api';

    try {
        const res = await fetch(`${apiBase}/customer/update-profile`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id: storedProfile.id,
                email,
                phone: cleanPhone,
                addresses: nextList
            })
        });
        const data = await res.json();
        if (res.ok && data.success && data.customer) {
            const updated = {
                ...storedProfile,
                ...data.customer,
                address: defItem?.address || '',
                landmark: defItem?.landmark || ''
            };
            localStorage.setItem('littiwale_customer_profile', JSON.stringify(updated));
            localStorage.setItem('littiwale_customer_user', JSON.stringify(updated));
            if (typeof window.showToast === 'function') window.showToast('Address removed', 'success');
            window.renderCustomerOrdersUI();
            window.switchProfileTab('address');
        }
    } catch (err) {
        if (typeof window.showAlert === 'function') window.showAlert('Could not delete address. Please try again.', { type: 'error' });
    }
};

window.fetchLiveGPSLocation = function () {
    const btn = document.getElementById('btn-fetch-gps');
    const msg = document.getElementById('gps-status-msg');
    const latInput = document.getElementById('cust-addr-lat');
    const lngInput = document.getElementById('cust-addr-lng');

    if (!navigator.geolocation) {
        alert('Geolocation is not supported by your browser.');
        return;
    }

    if (btn) { btn.disabled = true; btn.innerHTML = '<span>⏳ Capturing GPS location...</span>'; }
    if (msg) { msg.textContent = 'Acquiring high-accuracy GPS coordinates...'; msg.style.color = '#f59e0b'; }

    const onPosSuccess = (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        if (latInput) latInput.value = lat;
        if (lngInput) lngInput.value = lng;
        if (btn) { btn.disabled = false; btn.innerHTML = '<span>✅ GPS Location Linked!</span>'; btn.style.background = 'rgba(34,197,94,0.2)'; btn.style.color = '#22c55e'; btn.style.borderColor = '#22c55e'; }
        if (msg) { msg.innerHTML = `✅ <strong>Coordinates Linked:</strong> ${lat.toFixed(5)}, ${lng.toFixed(5)} <br><span style="color:#38bdf8;">Driver will get direct 1-tap Google Maps navigation!</span>`; msg.style.color = '#22c55e'; }
    };

    const onPosFallback = () => {
        navigator.geolocation.getCurrentPosition(
            onPosSuccess,
            (error) => {
                if (btn) { btn.disabled = false; btn.innerHTML = '<span>📍 Retry GPS Fetch</span>'; }
                if (msg) { msg.textContent = '⚠️ Could not get exact GPS. Please check browser location permissions or type address manually.'; msg.style.color = '#ef4444'; }
            },
            { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 }
        );
    };

    navigator.geolocation.getCurrentPosition(
        onPosSuccess,
        onPosFallback,
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 }
    );
};

window.handleSaveCustomerAddress = async function (e) {
    if (e) e.preventDefault();
    const editingId = (document.getElementById('cust-addr-editing-id')?.value || '').trim();
    const labelChoice = document.querySelector('input[name="custAddrLabel"]:checked')?.value || 'Home';
    const makeDefault = document.getElementById('cust-addr-make-default') ? document.getElementById('cust-addr-make-default').checked : true;
    const name = document.getElementById('cust-addr-name')?.value?.trim();
    const phone = document.getElementById('cust-addr-phone')?.value?.trim();
    const address = document.getElementById('cust-addr-text')?.value?.trim();
    const landmark = document.getElementById('cust-addr-landmark')?.value?.trim();
    const lat = document.getElementById('cust-addr-lat')?.value?.trim();
    const lng = document.getElementById('cust-addr-lng')?.value?.trim();
    const btn = document.getElementById('btn-save-address');

    if (!name || !phone || !address) {
        if (typeof window.showAlert === 'function') {
            window.showAlert('Please fill recipient name, phone, and address', { type: 'warning', title: 'Missing Details' });
        } else {
            alert('Please fill recipient name, phone, and address');
        }
        return;
    }

    if (btn) { btn.disabled = true; btn.textContent = 'Saving Address...'; }

    try {
        const storedProfile = JSON.parse(localStorage.getItem('littiwale_customer_profile') || localStorage.getItem('littiwale_customer_user') || '{}');
        const email = storedProfile.email || '';
        const apiBase = window.ADMIN_API_BASE_URL || 'https://admin.littiwale.co.in/api';

        const isNewPrimary = !editingId && ((window.cachedCustomerAddresses || []).length === 0);
        const addressObj = {
            id: editingId || ('addr_' + Date.now()),
            label: labelChoice,
            name,
            phone,
            address,
            landmark,
            latitude: lat ? parseFloat(lat) : null,
            longitude: lng ? parseFloat(lng) : null,
            mapsUrl: (lat && lng) ? `https://maps.google.com/?q=${lat},${lng}` : '',
            isDefault: Boolean(makeDefault || isNewPrimary)
        };

        const res = await fetch(`${apiBase}/customer/update-profile`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id: storedProfile.id,
                email: email,
                phone: phone,
                name: name,
                addressObj: addressObj
            })
        });

        const data = await res.json();
        if (res.ok && data.success && data.customer) {
            const defAddr = Array.isArray(data.customer.addresses) ? (data.customer.addresses.find(a => a.isDefault) || data.customer.addresses[0]) : null;
            const updated = {
                ...storedProfile,
                ...data.customer,
                address: defAddr?.address || address,
                landmark: defAddr?.landmark || landmark,
                latitude: defAddr?.latitude || lat,
                longitude: defAddr?.longitude || lng
            };
            localStorage.setItem('littiwale_customer_profile', JSON.stringify(updated));
            localStorage.setItem('littiwale_customer_user', JSON.stringify(updated));
            localStorage.setItem('littiwale_customer_phone', phone.replace(/\D/g, '').slice(-10));

            if (typeof window.showToast === 'function') window.showToast('✅ Address saved!', 'success');

            await window.fetchCustomerOrders(phone || email);
            window.switchProfileTab('address');
        } else {
            alert(data.error || 'Could not save address');
            if (btn) { btn.disabled = false; btn.textContent = '💾 Save Address'; }
        }
    } catch (err) {
        console.error(err);
        alert('Error saving address');
        if (btn) { btn.disabled = false; btn.textContent = '💾 Save Address'; }
    }
};

window.viewPastOrderDetails = function (orderId) {
    if (!orderId) return;
    try {
        localStorage.setItem('littiWaleActiveOrder', JSON.stringify({ id: orderId }));
    } catch (e) { }
    window.location.href = `track.html?id=${encodeURIComponent(orderId)}`;
};

window.switchCustomerAccount = function () {
    localStorage.removeItem('littiwale_customer_phone');
    localStorage.removeItem('littiwale_customer_profile');
    window.renderCustomerPhoneLookupView();
};

function getTargetOrderId() {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('orderId') || params.get('id');
    // Guard: never treat literal string 'undefined' or 'null' as a valid ID
    if (fromQuery && fromQuery !== 'undefined' && fromQuery !== 'null') return fromQuery;

    try {
        const stored = localStorage.getItem('littiWaleActiveOrder');
        if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed && parsed.id && parsed.id !== 'undefined' && parsed.id !== 'null') return parsed.id;
        }
    } catch (e) { }

    return null;
}

window.reorderPastOrder = function (orderId) {
    const ord = (window.cachedCustomerOrders || []).find(o => o._id === orderId);
    if (!ord || !ord.items || ord.items.length === 0) {
        if (typeof window.showAlert === 'function') {
            window.showAlert('Could not retrieve items from this order.', { type: 'error', title: 'Reorder Failed' });
        } else {
            alert('Could not retrieve items from this order.');
        }
        return;
    }

    // Save and pre-fill customer profile details
    let profile = null;
    try {
        const raw = localStorage.getItem('littiwale_customer_profile');
        if (raw) profile = JSON.parse(raw);
    } catch (e) { }

    if (!profile && (ord.customerName || ord.customerPhone || ord.deliveryAddress)) {
        profile = {
            name: ord.customerName || '',
            phone: ord.customerPhone || ord.whatsappPhone || '',
            address: ord.deliveryAddress || '',
            landmark: ord.landmark || ''
        };
        localStorage.setItem('littiwale_customer_profile', JSON.stringify(profile));
    }

    if (profile) {
        autoFillCheckoutFromSavedProfile(profile);
    }

    // Close customer orders drawer
    window.closeCustomerOrdersDrawer();

    let itemsAdded = 0;
    if (typeof window.reorderItemsIntoCart === 'function') {
        itemsAdded = window.reorderItemsIntoCart(ord.items);
    } else {
        // Fallback: save to littiWaleCart
        let currentCart = [];
        try {
            const stored = localStorage.getItem('littiWaleCart');
            if (stored) currentCart = JSON.parse(stored);
            if (!Array.isArray(currentCart)) currentCart = [];
        } catch (e) {
            currentCart = [];
        }

        ord.items.forEach(item => {
            const itemName = item.name || 'Dish Item';
            const itemPrice = Number(item.price) || 100;
            const itemQty = Number(item.quantity) || 1;
            const itemId = item._id || item.id || `dish_${itemName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

            const existingIdx = currentCart.findIndex(c => c.name === itemName || c.id === itemId);
            if (existingIdx > -1) {
                currentCart[existingIdx].quantity += itemQty;
            } else {
                currentCart.push({
                    id: itemId,
                    name: itemName,
                    price: itemPrice,
                    quantity: itemQty,
                    image: item.image || 'images/logo.png',
                    diet: item.diet || 'veg'
                });
            }
            itemsAdded += itemQty;
        });

        localStorage.setItem('littiWaleCart', JSON.stringify(currentCart));
        if (typeof updateCartUI === 'function') updateCartUI();
        if (typeof syncMenuWithCart === 'function') syncMenuWithCart();

        const cartDrawer = document.getElementById('cart-drawer');
        if (cartDrawer) {
            cartDrawer.classList.add('open');
            document.body.style.overflow = 'hidden';
        }
    }

    if (typeof toast !== 'undefined' && typeof toast.success === 'function') {
        toast.success(`Added ${itemsAdded} items to cart!`);
    } else if (typeof showToast === 'function') {
        showToast(`Added ${itemsAdded} items to cart!`, 'success');
    }
};

// ==========================================================================
// SAVED ADDRESSES & CUSTOMER PROFILE CONTROLLER (Multi-Address System)
// ==========================================================================
let customerSavedAddressesCache = [];
let selectedSavedAddressId = null;

function getAddressIcon(label) {
    const l = (label || '').toLowerCase();
    if (l.includes('home')) return '🏠';
    if (l.includes('office') || l.includes('work')) return '🏢';
    return '📍';
}

function renderSavedAddressPills(addresses) {
    const container = document.getElementById('saved-addresses-container');
    const pillsWrap = document.getElementById('saved-address-pills');
    if (!container || !pillsWrap) return;

    if (!Array.isArray(addresses) || addresses.length === 0) {
        container.style.display = 'none';
        pillsWrap.innerHTML = '';
        return;
    }

    container.style.display = 'block';
    pillsWrap.innerHTML = '';

    // Find default or first address to select if none selected
    if (!selectedSavedAddressId && addresses.length > 0) {
        const defaultAddr = addresses.find(a => a.isDefault) || addresses[0];
        selectedSavedAddressId = defaultAddr.id;
    }

    addresses.forEach(addr => {
        const isSelected = addr.id === selectedSavedAddressId;
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = `addr-pill ${isSelected ? 'active' : ''}`;
        pill.style.cssText = `
            display: inline-flex;
            align-items: center;
            gap: 5px;
            padding: 6px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 700;
            cursor: pointer;
            transition: all 0.2s ease;
            background: ${isSelected ? 'rgba(249,115,22,0.2)' : 'rgba(255,255,255,0.06)'};
            color: ${isSelected ? '#f97316' : '#cbd5e1'};
            border: 1.5px solid ${isSelected ? '#f97316' : 'rgba(255,255,255,0.15)'};
        `;
        pill.innerHTML = `<span>${getAddressIcon(addr.label)}</span> <span>${addr.label || 'Saved'}</span>`;
        pill.title = `${addr.address}${addr.landmark ? ' (' + addr.landmark + ')' : ''}`;

        pill.onclick = () => {
            selectedSavedAddressId = addr.id;
            renderSavedAddressPills(customerSavedAddressesCache);

            const addressInputs = [document.getElementById('checkout-address'), document.getElementById('cust-address'), document.getElementById('address')];
            const landmarkInputs = [document.getElementById('checkout-landmark'), document.getElementById('cust-landmark'), document.getElementById('landmark')];

            addressInputs.forEach(i => { if (i) i.value = addr.address; });
            landmarkInputs.forEach(i => { if (i) i.value = addr.landmark || ''; });
        };

        pillsWrap.appendChild(pill);
    });

    // ➕ Add New Address Pill
    const isNewActive = selectedSavedAddressId === 'NEW_ADDRESS';
    const newPill = document.createElement('button');
    newPill.type = 'button';
    newPill.className = `addr-pill ${isNewActive ? 'active' : ''}`;
    newPill.style.cssText = `
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 6px 12px;
        border-radius: 20px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.2s ease;
        background: ${isNewActive ? 'rgba(34,197,94,0.2)' : 'rgba(255,255,255,0.04)'};
        color: ${isNewActive ? '#22c55e' : '#94a3b8'};
        border: 1.5px dashed ${isNewActive ? '#22c55e' : 'rgba(255,255,255,0.25)'};
    `;
    newPill.innerHTML = `<span>➕</span> <span>Add New</span>`;
    newPill.title = 'Type a new delivery address';

    newPill.onclick = () => {
        selectedSavedAddressId = 'NEW_ADDRESS';
        renderSavedAddressPills(customerSavedAddressesCache);

        const addressInputs = [document.getElementById('checkout-address'), document.getElementById('cust-address'), document.getElementById('address')];
        const landmarkInputs = [document.getElementById('checkout-landmark'), document.getElementById('cust-landmark'), document.getElementById('landmark')];

        addressInputs.forEach(i => {
            if (i) {
                i.value = '';
                i.focus();
                i.placeholder = 'Enter new delivery address...';
            }
        });
        landmarkInputs.forEach(i => { if (i) i.value = ''; });
    };

    pillsWrap.appendChild(newPill);
}

window.loadCustomerProfileAndAddresses = async function (phone) {
    if (!phone) return;
    const cleanPhone = String(phone).replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10) return;

    try {
        const apiBase = window.ADMIN_API_BASE_URL || 'http://localhost:5001/api';
        const res = await fetch(`${apiBase}/customers/${cleanPhone}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.success) {
            // Auto fill name if currently empty
            if (data.name) {
                const nameInputs = [document.getElementById('checkout-name'), document.getElementById('cust-name'), document.getElementById('name')];
                nameInputs.forEach(i => {
                    if (i && !i.value.trim()) i.value = data.name;
                });
            }

            customerSavedAddressesCache = Array.isArray(data.addresses) ? data.addresses : [];
            if (customerSavedAddressesCache.length > 0) {
                // Find default address
                const defaultAddr = customerSavedAddressesCache.find(a => a.isDefault) || customerSavedAddressesCache[0];
                if (defaultAddr && (!selectedSavedAddressId || selectedSavedAddressId === 'NEW_ADDRESS')) {
                    selectedSavedAddressId = defaultAddr.id;
                    const addressInputs = [document.getElementById('checkout-address'), document.getElementById('cust-address'), document.getElementById('address')];
                    const landmarkInputs = [document.getElementById('checkout-landmark'), document.getElementById('cust-landmark'), document.getElementById('landmark')];
                    addressInputs.forEach(i => { if (i && !i.value.trim()) i.value = defaultAddr.address; });
                    landmarkInputs.forEach(i => { if (i && !i.value.trim()) i.value = defaultAddr.landmark || ''; });
                }
                renderSavedAddressPills(customerSavedAddressesCache);
            } else {
                const container = document.getElementById('saved-addresses-container');
                if (container) container.style.display = 'none';
            }
        }
    } catch (e) {
        console.warn('Could not load customer saved addresses:', e.message);
    }
};

function autoFillCheckoutFromSavedProfile(profile) {
    if (!profile) {
        try {
            const raw = localStorage.getItem('littiwale_customer_profile') || localStorage.getItem('littiwale_customer_user');
            if (raw) profile = JSON.parse(raw);
        } catch (e) { }
    }

    const userBadgeEl = document.getElementById('checkout-user-badge');
    const authBannerEl = document.getElementById('checkout-auth-banner');

    if (profile && (profile.name || profile.email || profile.phone)) {
        if (userBadgeEl) {
            userBadgeEl.innerHTML = `
                <span style="background:rgba(34, 197, 94, 0.15); color:#4ade80; border:1px solid rgba(34, 197, 94, 0.3); padding:4px 10px; border-radius:20px; font-weight:700; font-size:11px; display:inline-flex; align-items:center; gap:5px;">
                    <span>✓</span> ${profile.name || profile.email}
                </span>
                <button type="button" onclick="window.logoutCustomer()" style="background:none; border:none; color:#f87171; font-size:11px; cursor:pointer; text-decoration:underline; margin-left:6px;">Logout</button>
            `;
        }
        if (authBannerEl) {
            authBannerEl.style.display = 'none';
        }
    } else {
        if (userBadgeEl) userBadgeEl.innerHTML = '';
        if (authBannerEl) authBannerEl.style.display = 'flex';
    }

    const savedPhone = localStorage.getItem('littiwale_customer_phone') || (profile ? profile.phone : null);
    if (savedPhone) {
        window.loadCustomerProfileAndAddresses(savedPhone);
    }

    if (!profile) return;

    const nameInputs = [document.getElementById('checkout-name'), document.getElementById('cust-name'), document.getElementById('name')];
    const phoneInputs = [document.getElementById('checkout-phone'), document.getElementById('cust-phone'), document.getElementById('phone')];
    const emailInputs = [document.getElementById('checkout-email'), document.getElementById('cust-email'), document.getElementById('email')];
    const whatsappInputs = [document.getElementById('checkout-whatsapp'), document.getElementById('cust-whatsapp')];
    const addressInputs = [document.getElementById('checkout-address'), document.getElementById('cust-address'), document.getElementById('address')];
    const landmarkInputs = [document.getElementById('checkout-landmark'), document.getElementById('cust-landmark'), document.getElementById('landmark')];

    nameInputs.forEach(input => {
        if (input && profile.name && !input.value.trim()) input.value = profile.name;
    });
    phoneInputs.forEach(input => {
        if (input && profile.phone && !input.value.trim()) input.value = profile.phone;
    });
    emailInputs.forEach(input => {
        if (input && profile.email && !input.value.trim()) input.value = profile.email;
    });
    whatsappInputs.forEach(input => {
        if (input && (profile.whatsapp || profile.phone) && !input.value.trim()) input.value = profile.whatsapp || profile.phone;
    });
    addressInputs.forEach(input => {
        if (input && profile.address && !input.value.trim()) {
            if (!profile.address.toLowerCase().includes('self pickup') && !profile.address.toLowerCase().includes('takeaway')) {
                input.value = profile.address;
            }
        }
    });
    landmarkInputs.forEach(input => {
        if (input && profile.landmark && !input.value.trim()) input.value = profile.landmark;
    });
}

window.logoutCustomer = function () {
    localStorage.removeItem('littiwale_customer_profile');
    localStorage.removeItem('littiwale_customer_user');
    localStorage.removeItem('littiwale_customer_token');
    localStorage.removeItem('littiwale_customer_phone');
    localStorage.removeItem('littiwale_is_guest');
    location.reload();
};

// Auto-fill checkout and attach phone input listeners on DOM load
document.addEventListener('DOMContentLoaded', () => {
    autoFillCheckoutFromSavedProfile();

    const phoneInputs = [document.getElementById('checkout-phone'), document.getElementById('cust-phone'), document.getElementById('phone')];
    phoneInputs.forEach(input => {
        if (input) {
            const checkAndLoad = () => {
                const val = input.value.replace(/\D/g, '').slice(-10);
                if (val.length === 10) {
                    window.loadCustomerProfileAndAddresses(val);
                }
            };
            input.addEventListener('blur', checkAndLoad);
            input.addEventListener('input', () => {
                const val = input.value.replace(/\D/g, '').slice(-10);
                if (val.length === 10) checkAndLoad();
            });
        }
    });
});

// ==========================================================================
// FRONTEND PROGRESSIVE WEB APP (PWA) REGISTRATION & INSTALL CONTROLLER
// ==========================================================================
let deferredClientPwaPrompt = null;

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then(reg => console.log('✅ Littiwale Web App Service Worker Registered:', reg.scope))
            .catch(err => console.warn('Frontend PWA SW Register notice:', err));
    });
}

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredClientPwaPrompt = e;
    const heroBtn = document.getElementById('pwa-hero-install-btn');
    if (heroBtn) {
        heroBtn.onclick = async () => {
            if (deferredClientPwaPrompt) {
                deferredClientPwaPrompt.prompt();
                const { outcome } = await deferredClientPwaPrompt.userChoice;
                if (outcome === 'accepted') {
                    if (typeof showToast === 'function') showToast('App Installed on Device! 📲', 'success');
                }
                deferredClientPwaPrompt = null;
            }
        };
    }
});

// Setup click handler even before prompt fires (gives nice user feedback)
document.addEventListener('DOMContentLoaded', () => {
    const heroBtn = document.getElementById('pwa-hero-install-btn');
    if (heroBtn) {
        heroBtn.addEventListener('click', async () => {
            if (deferredClientPwaPrompt) {
                deferredClientPwaPrompt.prompt();
                const { outcome } = await deferredClientPwaPrompt.userChoice;
                if (outcome === 'accepted') {
                    if (typeof showToast === 'function') showToast('App Installed on Device! 📲', 'success');
                }
                deferredClientPwaPrompt = null;
            } else {
                if (typeof showToast === 'function') {
                    showToast('Tap Menu (⋮) in Chrome and select "Install App" or "Add to Home Screen"', 'info');
                } else {
                    alert('Tap Menu (⋮) in Chrome and select "Install App" or "Add to Home Screen"');
                }
            }
        });
    }
});

window.addEventListener('appinstalled', () => {
    console.log('✅ Littiwale Web App Installed Successfully');
});

// Dynamic Navbar Auth Button (Switches between "Sign In" and "Customer Name / Orders")
function updateNavAuthButton() {
    try {
        const profile = JSON.parse(localStorage.getItem('littiwale_customer_profile') || '{}');
        const phone = localStorage.getItem('littiwale_customer_phone');
        const authText = document.getElementById('nav-auth-text');
        const authBtn = document.getElementById('nav-auth-btn');

        if ((profile && profile.name) || phone) {
            const firstName = (profile.name || 'Account').split(' ')[0];
            if (authText) authText.textContent = firstName;
            if (authBtn) {
                authBtn.href = '/orders.html';
                authBtn.title = `Logged in as ${profile.name || phone} • View Orders & Profile`;
            }
        } else {
            if (authText) authText.textContent = 'Sign In';
            if (authBtn) {
                authBtn.href = '/login.html';
                authBtn.title = 'Sign In / Register';
            }
        }
    } catch (e) { }
}

window.addEventListener('DOMContentLoaded', updateNavAuthButton);
window.addEventListener('load', updateNavAuthButton);
