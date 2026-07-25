/**
 * อิ่มดี (IMDEE) — Frontend core library
 * namespace เดียว window.IMDEE : { base, apiBase, auth, api, cart, ui, util }
 * ทุกหน้าใช้ร่วมกัน — page script เรียก IMDEE.api.* / IMDEE.cart.* / IMDEE.ui.* / IMDEE.auth.*
 * ไม่มี dependency ภายนอก (vanilla fetch)
 */
(function (w) {
    'use strict';

    // ---- base path detection (รองรับ subfolder เช่น /week4/merchant/) ----
    var path = w.location.pathname;
    var i = path.indexOf('/week4/');
    var BASE = i >= 0 ? path.slice(0, i + 7) : '/week4/';
    var API = BASE + 'api';

    var LS = {
        token: 'imdee_token',
        user: 'imdee_user',
        cart: 'imdee_cart'
    };

    // ================= AUTH =================
    var auth = {
        token: function () { try { return localStorage.getItem(LS.token) || null; } catch (e) { return null; } },
        setToken: function (t) { try { t ? localStorage.setItem(LS.token, t) : localStorage.removeItem(LS.token); } catch (e) {} },
        user: function () { try { return JSON.parse(localStorage.getItem(LS.user) || 'null'); } catch (e) { return null; } },
        setUser: function (u) { try { u ? localStorage.setItem(LS.user, JSON.stringify(u)) : localStorage.removeItem(LS.user); } catch (e) {} },
        isLoggedIn: function () { return !!auth.token(); },
        loginSession: function (data) { if (data && data.token) { auth.setToken(data.token); } if (data && data.user) { auth.setUser(data.user); } },
        clear: function () { auth.setToken(null); auth.setUser(null); },
        /** ถ้ายังไม่ล็อกอิน เด้งไป login (คืน true ถ้าผ่าน) */
        requireAuth: function (returnTo) {
            if (auth.isLoggedIn()) return true;
            var url = BASE + 'login.html';
            var back = returnTo || (w.location.pathname.split('/').pop() + w.location.search);
            w.location.href = url + '?return=' + encodeURIComponent(back);
            return false;
        }
    };

    // ================= API CLIENT =================
    function request(method, epath, body, opts) {
        opts = opts || {};
        var headers = { 'Accept': 'application/json' };
        if (body !== undefined && body !== null) headers['Content-Type'] = 'application/json';
        var t = auth.token();
        if (t && !opts.noAuth) headers['Authorization'] = 'Bearer ' + t;
        var url = API + (epath.charAt(0) === '/' ? epath : '/' + epath);
        return fetch(url, {
            method: method,
            headers: headers,
            body: body !== undefined && body !== null ? JSON.stringify(body) : undefined,
            credentials: 'same-origin'
        }).then(function (res) {
            return res.text().then(function (txt) {
                var json;
                try { json = txt ? JSON.parse(txt) : {}; } catch (e) { json = { success: false, error: { code: 'bad_response', message: 'เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง' } }; }
                if (!res.ok || json.success === false) {
                    var err = (json && json.error) || { code: 'error', message: 'เกิดข้อผิดพลาด (' + res.status + ')' };
                    err.status = res.status;
                    if (res.status === 401 && !opts.noAuthRedirect) { auth.clear(); }
                    return Promise.reject(err);
                }
                return json.data !== undefined ? json.data : json;
            });
        });
    }

    var api = {
        raw: request,
        get: function (p, opts) { return request('GET', p, null, opts); },
        post: function (p, b, opts) { return request('POST', p, b, opts); },
        put: function (p, b, opts) { return request('PUT', p, b, opts); },
        del: function (p, opts) { return request('DELETE', p, null, opts); },

        // auth
        register: function (b) { return request('POST', '/auth/register', b, { noAuth: true }).then(function (d) { auth.loginSession(d); return d; }); },
        login: function (b) { return request('POST', '/auth/login', b, { noAuth: true }).then(function (d) { auth.loginSession(d); return d; }); },
        otpRequest: function (b) { return request('POST', '/auth/otp/request', b, { noAuth: true }); },
        otpVerify: function (b) { return request('POST', '/auth/otp/verify', b, { noAuth: true }).then(function (d) { auth.loginSession(d); return d; }); },
        me: function () { return request('GET', '/auth/me'); },
        logout: function () { return request('POST', '/auth/logout', {}).catch(function () {}).then(function () { auth.clear(); }); },
        passwordChange: function (b) { return request('POST', '/auth/password/change', b); },
        passwordForgot: function (b) { return request('POST', '/auth/password/forgot', b, { noAuth: true }); },
        passwordReset: function (b) { return request('POST', '/auth/password/reset', b, { noAuth: true }); },

        // catalog
        restaurant: function (slug) { return request('GET', '/catalog/restaurant' + (slug ? '?slug=' + encodeURIComponent(slug) : ''), null, { noAuth: true }); },
        categories: function () { return request('GET', '/catalog/categories', null, { noAuth: true }); },
        products: function (q) {
            var qs = q ? '?' + Object.keys(q).filter(function (k) { return q[k] != null && q[k] !== ''; }).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&') : '';
            return request('GET', '/catalog/products' + qs, null, { noAuth: true });
        },
        product: function (id) { return request('GET', '/catalog/products/' + id, null, { noAuth: true }); },

        // orders
        quote: function (b) { return request('POST', '/orders/quote', b, { noAuth: true }); },
        createOrder: function (b) { return request('POST', '/orders', b); },
        orders: function () { return request('GET', '/orders'); },
        order: function (no) { return request('GET', '/orders/' + encodeURIComponent(no)); },
        cancelOrder: function (no) { return request('POST', '/orders/' + encodeURIComponent(no) + '/cancel', {}); },

        // promo
        validatePromo: function (b) { return request('POST', '/promo/validate', b, { noAuth: true }); },

        // profile/addresses
        profile: function () { return request('GET', '/profile'); },
        updateProfile: function (b) { return request('PUT', '/profile', b); },
        addresses: function () { return request('GET', '/addresses'); },
        addAddress: function (b) { return request('POST', '/addresses', b); },
        updateAddress: function (id, b) { return request('PUT', '/addresses/' + id, b); },
        deleteAddress: function (id) { return request('DELETE', '/addresses/' + id); },

        // notifications
        notifications: function () { return request('GET', '/notifications'); },
        markNotifRead: function (id) { return request('POST', '/notifications/read', id ? { id: id } : {}); },

        // merchant
        merchantDashboard: function () { return request('GET', '/merchant/dashboard'); },
        merchantOrders: function (status) { return request('GET', '/merchant/orders' + (status ? '?status=' + status : '')); },
        merchantOrderStatus: function (id, status) { return request('POST', '/merchant/orders/' + id + '/status', { status: status }); },
        merchantProducts: function () { return request('GET', '/merchant/products'); },
        merchantCreateProduct: function (b) { return request('POST', '/merchant/products', b); },
        merchantUpdateProduct: function (id, b) { return request('PUT', '/merchant/products/' + id, b); },
        merchantDeleteProduct: function (id) { return request('DELETE', '/merchant/products/' + id); },
        merchantCategories: function () { return request('GET', '/merchant/categories'); },

        // admin
        adminOverview: function () { return request('GET', '/admin/overview'); },
        adminTenants: function () { return request('GET', '/admin/tenants'); },
        adminCreateTenant: function (b) { return request('POST', '/admin/tenants', b); },
        adminUpdateTenant: function (id, b) { return request('PUT', '/admin/tenants/' + id, b); },
        adminUsers: function () { return request('GET', '/admin/users'); }
    };

    // ================= CART (localStorage) =================
    // item: {product_id,name,price,image,qty,options:[{id,group,name,price_delta}]}
    var cart = {
        items: function () { try { return JSON.parse(localStorage.getItem(LS.cart) || '[]'); } catch (e) { return []; } },
        save: function (items) { try { localStorage.setItem(LS.cart, JSON.stringify(items)); } catch (e) {} cart._emit(); },
        count: function () { return cart.items().reduce(function (n, it) { return n + (it.qty || 0); }, 0); },
        _key: function (it) { return it.product_id + '|' + (it.options || []).map(function (o) { return o.id; }).sort().join(','); },
        add: function (item, qty) {
            qty = qty || 1;
            var items = cart.items();
            var k = cart._key(item);
            var found = items.filter(function (it) { return cart._key(it) === k; })[0];
            if (found) { found.qty += qty; }
            else { item.qty = qty; items.push(item); }
            cart.save(items);
        },
        setQty: function (key, qty) {
            var items = cart.items();
            for (var j = 0; j < items.length; j++) {
                if (cart._key(items[j]) === key) { items[j].qty = qty; if (qty <= 0) items.splice(j, 1); break; }
            }
            cart.save(items);
        },
        remove: function (key) { cart.setQty(key, 0); },
        clear: function () { cart.save([]); },
        subtotal: function () {
            return cart.items().reduce(function (s, it) {
                var unit = Number(it.price) + (it.options || []).reduce(function (a, o) { return a + Number(o.price_delta || 0); }, 0);
                return s + unit * it.qty;
            }, 0);
        },
        /** payload สำหรับ /orders/quote และ /orders */
        toPayload: function () {
            return cart.items().map(function (it) {
                return { product_id: it.product_id, qty: it.qty, options: (it.options || []).map(function (o) { return o.id; }) };
            });
        },
        _emit: function () { try { w.dispatchEvent(new CustomEvent('imdee:cart', { detail: { count: cart.count() } })); } catch (e) {} }
    };

    // ================= UI HELPERS =================
    var STATUS_LABEL = {
        pending: 'รอร้านยืนยัน', confirmed: 'ร้านรับออเดอร์แล้ว', preparing: 'กำลังปรุงอาหาร',
        on_the_way: 'กำลังจัดส่ง', delivered: 'จัดส่งแล้ว', cancelled: 'ยกเลิก'
    };
    var ui = {
        money: function (n) {
            n = Number(n || 0);
            return '฿' + n.toLocaleString('th-TH', { minimumFractionDigits: (n % 1 === 0 ? 0 : 2), maximumFractionDigits: 2 });
        },
        statusLabel: function (s) { return STATUS_LABEL[s] || s; },
        escapeHtml: function (s) {
            return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
                return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
            });
        },
        toast: function (msg, type) {
            type = type || 'info';
            var colors = { success: '#1E9E5A', error: '#E8452C', info: '#2A211B', warning: '#F5B841' };
            var el = document.createElement('div');
            el.className = 'imdee-toast';
            el.textContent = msg;
            el.style.cssText = 'position:fixed;left:50%;bottom:88px;transform:translateX(-50%) translateY(20px);z-index:9999;' +
                'background:' + (colors[type] || colors.info) + ';color:#fff;padding:12px 20px;border-radius:14px;font-size:14px;' +
                'font-family:Prompt,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.2);opacity:0;transition:.3s;max-width:88%;text-align:center;';
            document.body.appendChild(el);
            requestAnimationFrame(function () { el.style.opacity = '1'; el.style.transform = 'translateX(-50%) translateY(0)'; });
            setTimeout(function () { el.style.opacity = '0'; el.style.transform = 'translateX(-50%) translateY(20px)'; setTimeout(function () { el.remove(); }, 300); }, 2600);
        },
        loading: function (on) {
            var id = 'imdee-loading';
            var ex = document.getElementById(id);
            if (on) {
                if (ex) return;
                var d = document.createElement('div');
                d.id = id;
                d.style.cssText = 'position:fixed;inset:0;z-index:9998;background:rgba(255,248,245,.6);display:flex;align-items:center;justify-content:center;backdrop-filter:blur(2px);';
                d.innerHTML = '<div style="width:44px;height:44px;border:4px solid #FBD9CF;border-top-color:#E8452C;border-radius:50%;animation:imdeeSpin .8s linear infinite"></div>';
                document.body.appendChild(d);
                if (!document.getElementById('imdee-spin-style')) {
                    var st = document.createElement('style'); st.id = 'imdee-spin-style';
                    st.textContent = '@keyframes imdeeSpin{to{transform:rotate(360deg)}}';
                    document.head.appendChild(st);
                }
            } else if (ex) { ex.remove(); }
        },
        timeAgo: function (dt) {
            if (!dt) return '';
            var t = new Date(dt.replace(' ', 'T'));
            var s = Math.floor((Date.now() - t.getTime()) / 1000);
            if (s < 60) return 'เมื่อสักครู่';
            if (s < 3600) return Math.floor(s / 60) + ' นาทีที่แล้ว';
            if (s < 86400) return Math.floor(s / 3600) + ' ชั่วโมงที่แล้ว';
            if (s < 172800) return 'เมื่อวาน';
            return Math.floor(s / 86400) + ' วันที่แล้ว';
        },
        /** แปลง path รูปจาก API (relative) เป็น absolute ใต้ /week4/ */
        asset: function (p) {
            if (!p) return BASE + 'assets/images/imdee-icon-192.png';
            if (/^https?:|^data:/.test(p)) return p;
            return BASE + p.replace(/^\/?/, '');
        }
    };

    var util = {
        query: function (k) { return new URLSearchParams(w.location.search).get(k); },
        go: function (page) { w.location.href = BASE + page; }
    };

    w.IMDEE = { base: BASE, apiBase: API, auth: auth, api: api, cart: cart, ui: ui, util: util };

    // ---- greeting: แสดงชื่อจริงเมื่อ login, ถ้ายังไม่ login ไม่โชว์ชื่อ (ทุกหน้า) ----
    function applyGreeting() {
        var u = auth.user();
        var h = new Date().getHours();
        var tg = h < 12 ? 'สวัสดีตอนเช้า' : (h < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น');

        // sidebar author-box (มีเกือบทุกหน้า)
        var boxes = document.querySelectorAll('.author-box');
        for (var i = 0; i < boxes.length; i++) {
            var nameEl = boxes[i].querySelector('.name');
            var spanEl = boxes[i].querySelector('.dz-info span');
            if (u) {
                if (spanEl) spanEl.textContent = tg;
                if (nameEl) nameEl.textContent = u.name || 'สมาชิกอิ่มดี';
            } else {
                if (spanEl) spanEl.textContent = 'ยินดีต้อนรับ';
                if (nameEl) {
                    nameEl.textContent = '';
                    var a = document.createElement('a');
                    a.href = BASE + 'login.html';
                    a.textContent = 'เข้าสู่ระบบ / สมัคร';
                    a.style.color = 'inherit';
                    nameEl.appendChild(a);
                }
            }
        }

        // home hero (หน้าแรก) — h3.name มี 👋
        var hero = document.querySelector('.inner-wrapper .dz-info .name');
        if (hero) {
            var heroSpan = hero.parentNode.querySelector('span');
            if (u) {
                hero.textContent = (u.name || 'สมาชิกอิ่มดี') + ' 👋';
                if (heroSpan) heroSpan.textContent = tg;
            } else {
                hero.textContent = 'ยินดีต้อนรับ 👋';
                if (heroSpan) heroSpan.textContent = 'หิวแล้วใช่ไหม? เลือกเมนูได้เลย';
            }
        }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyGreeting);
    else applyGreeting();
})(window);
