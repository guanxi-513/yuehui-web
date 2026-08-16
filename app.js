/* ================================================================
 * 情侣邀约网页 - 前端交互脚本（多品类约会项目版）
 * ================================================================
 * 📢 重要提示（使用Cpolar内网穿透时）：
 *    如果使用 Cpolar 将本地服务映射到公网，
 *    请把下方 API_URL 替换为 Cpolar 生成的公网地址 + /submit
 *    例如：const API_URL = "https://xxxxx.cpolar.top/submit";
 *    本地运行时保持默认的 localhost:3000 即可
 * ================================================================ */

// ========== 接口地址（Cpolar穿透时改这里！） ==========
const API_URL = "http://localhost:3000/submit";
// ========================================================

/* ================================================================
 * 约会项目配置（后续想增删改项目，只需要改这个数组即可！）
 * 结构：[{
 *   name:   "板块名称",
 *   emoji:  "板块标题 emoji",
 *   items:  [{ name: "项目名称", emoji: "项目 emoji" }, ...]
 * }, ...]
 * ================================================================ */
const DATE_CATEGORIES = [
    {
        name: "美食聚餐类",
        emoji: "🍽️",
        items: [
            { name: "火锅",         emoji: "🍲" },
            { name: "烤肉",         emoji: "🥩" },
            { name: "川菜",         emoji: "🌶️" },
            { name: "粤菜",         emoji: "🥟" },
            { name: "湘菜",         emoji: "🍜" },
            { name: "西餐牛排",     emoji: "🥗" },
            { name: "披萨",         emoji: "🍕" },
            { name: "汉堡炸鸡",     emoji: "🍔" },
            { name: "寿司日料",     emoji: "🍣" },
            { name: "泰餐东南亚菜", emoji: "🥘" },
            { name: "麻辣烫冒菜",   emoji: "🍢" },
            { name: "小龙虾",       emoji: "🦞" },
            { name: "馄饨面馆",     emoji: "🍜" },
        ]
    },
    {
        name: "轻食下午茶",
        emoji: "🍰",
        items: [
            { name: "奶茶甜品",    emoji: "🧋" },
            { name: "咖啡下午茶",  emoji: "☕" },
            { name: "冰淇淋",      emoji: "🍦" },
        ]
    },
    {
        name: "休闲娱乐类",
        emoji: "🎡",
        items: [
            { name: "电影院看电影",  emoji: "🎬" },
            { name: "散步逛公园",    emoji: "🌳" },
            { name: "逛街探店",      emoji: "🛍️" },
            { name: "抓娃娃",        emoji: "🧸" },
            { name: "KTV唱歌",       emoji: "🎤" },
            { name: "密室逃脱",      emoji: "🔐" },
            { name: "电玩城",        emoji: "🎮" },
            { name: "美术馆/展览",   emoji: "🖼️" },
        ]
    }
];

// 不同意按钮点击次数
let refuseCount = 0;
// 最多点击多少次不同意触发拒绝页
const MAX_REFUSE = 5;
// 当前选中的时间
let selectedTime = "";
// 当前选中的约会项目数组（多选，每个格式："板块名｜项目名"）
let selectedDateItems = [];

/* ---------- 页面元素引用 ---------- */
const pages = {
    home:   document.getElementById("page-home"),
    choose: document.getElementById("page-choose"), // 约会项目选择页（原 page-time）
    refuse: document.getElementById("page-refuse")
};

const btnAgree        = document.getElementById("btn-agree");
const btnRefuse       = document.getElementById("btn-refuse");
const refuseHint      = document.getElementById("refuse-hint");
const btnConfirm      = document.getElementById("btn-confirm-time");
const selectedTimeEl  = document.getElementById("selected-time");
const quickBtns       = document.querySelectorAll(".quick-btn");
const datePicker      = document.getElementById("date-picker");
const timePicker      = document.getElementById("time-picker");
const categoryContainer = document.getElementById("category-container");
const timePanel       = document.getElementById("time-panel");

/* ================================================================
 * 渲染三大品类 + 项目卡片（从 DATE_CATEGORIES 数组动态生成）
 * ================================================================ */
function renderCategoryCards() {
    categoryContainer.innerHTML = DATE_CATEGORIES.map(cat => `
        <div class="category-section">
            <div class="category-header">
                <span class="cat-emoji">${cat.emoji}</span>
                <span class="cat-name">${cat.name}</span>
            </div>
            <div class="item-grid">
                ${cat.items.map(item => `
                    <div class="item-card" data-category="${cat.name}" data-item="${item.name}">
                        <span class="item-emoji">${item.emoji}</span>
                        <span class="item-name">${item.name}</span>
                    </div>
                `).join("")}
            </div>
        </div>
    `).join("");

    // 绑定卡片点击：单选
    categoryContainer.querySelectorAll(".item-card").forEach(card => {
        card.addEventListener("click", () => onSelectItem(card));
    });
}

/* ================================================================
 * 选中/取消选中一个约会项目卡片（多选：可同时选多个，再点一次取消）
 * ================================================================ */
function onSelectItem(card) {
    const catName  = card.dataset.category;
    const itemName = card.dataset.item;
    const value    = `${catName}｜${itemName}`;

    // 切换选中态
    const idx = selectedDateItems.indexOf(value);
    if (idx === -1) {
        // 选中：加进数组
        selectedDateItems.push(value);
        card.classList.add("selected");
    } else {
        // 已选中 → 取消
        selectedDateItems.splice(idx, 1);
        card.classList.remove("selected");
    }

    // 只要有 ≥1 个项目选中，就显示时间选择面板
    if (selectedDateItems.length > 0 && timePanel.classList.contains("hidden")) {
        timePanel.classList.remove("hidden");
        setTimeout(() => timePanel.scrollIntoView({ behavior: "smooth", block: "nearest" }), 120);
    }

    // 更新确认按钮可用态
    refreshConfirmButton();
}

/* ================================================================
 * 确认按钮：必须「至少选 1 个项目」+「选了时间」才能点
 * ================================================================ */
function refreshConfirmButton() {
    const ok = selectedDateItems.length > 0 && !!selectedTime;
    if (ok) {
        btnConfirm.disabled = false;
        btnConfirm.classList.remove("btn-confirm-disabled");
    } else {
        btnConfirm.disabled = true;
        btnConfirm.classList.add("btn-confirm-disabled");
    }
}

/* ---------- 初始化：爱心飘落动画 ---------- */
function initFallingHearts() {
    const container = document.getElementById("hearts-container");
    const heartEmojis = ["❤️", "💖", "💕", "💗", "💓", "💝", "🌸"];

    // 每 600ms 生成一颗爱心
    setInterval(() => {
        const heart = document.createElement("span");
        heart.className = "falling-heart";
        heart.textContent = heartEmojis[Math.floor(Math.random() * heartEmojis.length)];

        heart.style.left = Math.random() * 100 + "%";
        const size = 14 + Math.random() * 22;
        heart.style.fontSize = size + "px";
        const duration = 4 + Math.random() * 4;
        heart.style.animationDuration = duration + "s";
        heart.style.opacity = 0.5 + Math.random() * 0.5;

        container.appendChild(heart);
        setTimeout(() => heart.remove(), duration * 1000 + 200);
    }, 600);
}

/* ---------- 页面切换（淡入淡出） ---------- */
function switchPage(pageName) {
    // 先移除所有 active
    Object.values(pages).forEach(p => p.classList.remove("active"));

    // 控制不同意按钮的显示：仅首页显示
    if (pageName === "home") {
        document.body.classList.add("show-refuse-btn");
        resetRefuseButtonPosition();
    } else {
        document.body.classList.remove("show-refuse-btn");
    }

    setTimeout(() => {
        pages[pageName].classList.add("active");
        window.scrollTo({ top: 0, behavior: "smooth" });
    }, 50);
}

/* ---------- 重置不同意按钮到初始位置 ---------- */
function resetRefuseButtonPosition() {
    btnRefuse.classList.remove("moving", "is-flying");
    btnRefuse.style.top = "";
    btnRefuse.style.left = "";
    btnRefuse.style.right = "";
    btnRefuse.style.bottom = "";
    btnRefuse.style.width = "";
}

/* ---------- 提交数据到后端（新增 dateType 字段） ---------- */
async function submitResult(status, dateType = "", timeValue = "") {
    const payload = {
        status: status,
        dateType: dateType,                // 约会项目（拒绝时为空）
        selectTime: timeValue,             // 选中时间（拒绝时为空）
        visitTime: new Date().toLocaleString("zh-CN", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        })
    };

    console.log("[提交数据]", payload);

    try {
        await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
    } catch (err) {
        // 外网没网或者服务停了也别弹报错打断女友体验
        console.warn("[提交失败，不影响页面交互]", err);
    }
}

/* ---------- 发送同意 ---------- */
function sendAccept() {
    // 多个约会项目用「、」拼接成字符串提交
    return submitResult("accept", selectedDateItems.join("、"), selectedTime);
}

/* ---------- 发送拒绝 ---------- */
function sendRefuse() {
    return submitResult("refuse", "", "");
}

/* ---------- 快捷时间选项点击 ---------- */
quickBtns.forEach(btn => {
    btn.addEventListener("click", () => {
        quickBtns.forEach(b => b.classList.remove("selected"));
        btn.classList.add("selected");
        selectedTime = btn.dataset.time;
        selectedTimeEl.textContent = selectedTime;
        // 手动时间清空（有快捷就不用手动了）
        datePicker.value = "";
        timePicker.value = "";
        refreshConfirmButton();
    });
});

/* ---------- 手动选择日期/时间 ---------- */
function onCustomTimeChange() {
    if (datePicker.value || timePicker.value) {
        // 取两者中选中的，格式友好
        let t = "";
        if (datePicker.value) {
            const [y, m, d] = datePicker.value.split("-");
            t += `${y}年${Number(m)}月${Number(d)}日 `;
        }
        if (timePicker.value) {
            t += timePicker.value;
        } else {
            t += "（未选时刻）";
        }
        selectedTime = t.trim();
        selectedTimeEl.textContent = selectedTime;
        // 取消快捷高亮
        quickBtns.forEach(b => b.classList.remove("selected"));
    }
    refreshConfirmButton();
}
datePicker.addEventListener("change", onCustomTimeChange);
timePicker.addEventListener("change", onCustomTimeChange);

/* ---------- 同意按钮 → 跳到项目选择页 ---------- */
btnAgree.addEventListener("click", () => {
    // 每次进入选择页都重置状态（避免上次选的残留）
    selectedDateItems = [];
    selectedTime = "";
    selectedTimeEl.textContent = "还没选呢~";
    quickBtns.forEach(b => b.classList.remove("selected"));
    datePicker.value = "";
    timePicker.value = "";
    timePanel.classList.add("hidden");
    // 清掉所有卡片的选中态
    categoryContainer.querySelectorAll(".item-card.selected").forEach(c => c.classList.remove("selected"));
    refreshConfirmButton();

    switchPage("choose");
});

/* ---------- 不同意按钮：瞬移 + 计数 ---------- */
const REFUSE_HINTS = [
    "哼！还想跑？😜 再点一次试试~",
    "嘿嘿，抓不到我吧！😝 继续加油~",
    "你确定不要和我约会吗🥺 给你机会重来哦",
    "最后两次啦！真的忍心拒绝我嘛😢",
    "最后一次警告哦！再点我就要…就要哭了😭"
];

btnRefuse.addEventListener("click", () => {
    // 瞬移（即使触发了第5次也先跳一下再走，更有仪式感）
    moveRefuseButton();

    refuseCount++;
    const left = MAX_REFUSE - refuseCount;

    if (refuseCount >= MAX_REFUSE) {
        // 累计 5 次 → 提交拒绝 + 跳拒绝页
        refuseHint.textContent = "";
        sendRefuse();
        setTimeout(() => switchPage("refuse"), 300);
        return;
    }

    // 提示信息
    refuseHint.textContent = REFUSE_HINTS[refuseCount - 1] || `还能再点 ${left} 次！`;
    // 3s 后提示自动淡出（由 CSS 控制，这里不需要手动隐）
    setTimeout(() => { if (!refuseHint.textContent.includes("再点")) {} }, 3000);
});

/* ---------- 确认按钮 → 提交 + 弹成功通知 ---------- */
const successModal  = document.getElementById("success-modal");
const successDesc   = document.getElementById("success-desc");
const successClose  = document.getElementById("success-close");

btnConfirm.addEventListener("click", async () => {
    if (selectedDateItems.length === 0 || !selectedTime) return;

    btnConfirm.disabled = true;
    btnConfirm.textContent = "提交中…🎀";

    await sendAccept();

    // 弹出成功通知，显示选了哪些项目 + 什么时间
    const itemsText = selectedDateItems.map(s => s.split("｜")[1]).join("、");
    successDesc.innerHTML = `已帮你记下啦~<br>🎀 约会项目：${itemsText}<br>🕐 约会时间：${selectedTime}`;
    successModal.classList.add("show");

    btnConfirm.textContent = "确定就选这些！🎀";
    btnConfirm.disabled = false;
});

// 关闭弹窗
successClose.addEventListener("click", () => {
    successModal.classList.remove("show");
});

/* ---------- 不同意按钮：全屏随机瞬移 ---------- */
function moveRefuseButton() {
    // 第一次点击：进入"飞行模式"
    if (!btnRefuse.classList.contains("is-flying")) {
        btnRefuse.classList.add("is-flying");
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const btnW = Math.min(vw - 32, 448);
    const btnH = btnRefuse.offsetHeight || 64;

    // 安全边距：避开浏览器地址栏/底部工具栏
    const SAFE_TOP = 90;
    const SAFE_BOTTOM = 100;
    const SAFE_SIDE = 12;

    const minTop = SAFE_TOP;
    const maxTop  = Math.max(minTop + 10, vh - btnH - SAFE_BOTTOM);
    const minLeft = SAFE_SIDE;
    const maxLeft = Math.max(minLeft + 10, vw - btnW - SAFE_SIDE);

    // 避开同意按钮矩形（防止重叠找不到）
    const agreeRect = btnAgree.getBoundingClientRect();
    const AVOID_MARGIN = 16;
    function overlapsAgree(top, left) {
        const rBtm   = top + btnH;
        const rRight = left + btnW;
        const aTop   = agreeRect.top - AVOID_MARGIN;
        const aBtm   = agreeRect.bottom + AVOID_MARGIN;
        const aLeft  = agreeRect.left - AVOID_MARGIN;
        const aRight = agreeRect.right + AVOID_MARGIN;
        return !(rBtm < aTop || top > aBtm || rRight < aLeft || left > aRight);
    }

    let newTop, newLeft, tries = 0;
    do {
        newTop  = minTop  + Math.random() * (maxTop  - minTop);
        newLeft = minLeft + Math.random() * (maxLeft - minLeft);
        tries++;
    } while (tries < 8 && overlapsAgree(newTop, newLeft));

    btnRefuse.classList.add("moving");
    btnRefuse.style.top    = newTop  + "px";
    btnRefuse.style.left   = newLeft + "px";
    btnRefuse.style.right  = "auto";
    btnRefuse.style.bottom = "auto";
    btnRefuse.style.width  = btnW    + "px";

    setTimeout(() => btnRefuse.classList.remove("moving"), 320);
}

/* ================================================================
 * 通用拖拽引擎（手指按住拖动 / 松手弹性回弹）
 * 适用：所有装饰表情 + 所有按钮 + 约会项目卡片
 * ================================================================ */
const DRAG_CLICK_THRESHOLD = 5;

function makeDraggable(el) {
    let startX = 0, startY = 0;
    let dragging = false, moved = false;
    let pointerId = null;
    let savedInlineAnim = "";

    function cleanup() { if (dragging) endDrag({}); }

    function endDrag(e) {
        if (!dragging) return;
        dragging = false;
        try { if (pointerId != null) el.releasePointerCapture(pointerId); } catch (_) {}
        pointerId = null;

        el.classList.remove("is-dragging");
        document.body.classList.remove("global-dragging");
        document.documentElement.classList.remove("global-dragging");

        if (moved) {
            el.style.transform = "";
            el.__suppressNextClick = true;
            setTimeout(() => { el.style.animation = savedInlineAnim; }, 50);
        } else {
            el.style.transform = "";
            el.style.animation = savedInlineAnim;
        }
        savedInlineAnim = "";
        window.removeEventListener("pointerup", cleanup);
        window.removeEventListener("pointercancel", cleanup);
    }

    el.addEventListener("pointerdown", (e) => {
        if (el.disabled) return;
        const computed = window.getComputedStyle(el).transform;
        if (computed && computed !== "none") {
            el.style.transform = computed;
            void el.offsetWidth;
        }
        savedInlineAnim = el.style.animation || "";
        el.style.animation = "none";

        pointerId = e.pointerId;
        try { el.setPointerCapture(pointerId); } catch (_) {}
        startX = e.clientX; startY = e.clientY;
        dragging = true; moved = false;

        el.classList.add("is-dragging");
        document.body.classList.add("global-dragging");
        document.documentElement.classList.add("global-dragging");
        window.addEventListener("pointerup", cleanup, { once: true });
        window.addEventListener("pointercancel", cleanup, { once: true });
    }, { passive: false });

    el.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (!moved && (Math.abs(dx) >= DRAG_CLICK_THRESHOLD || Math.abs(dy) >= DRAG_CLICK_THRESHOLD)) {
            moved = true;
        }
        if (moved && e.cancelable) { try { e.preventDefault(); } catch (_) {} }
        el.style.transform = `translate(${dx}px, ${dy}px)`;
    }, { passive: false });

    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);
    el.addEventListener("lostpointercapture", endDrag);

    el.addEventListener("click", (e) => {
        if (el.__suppressNextClick) {
            el.__suppressNextClick = false;
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            return false;
        }
    }, true);
}

/* ---------- 初始化所有可拖拽元素 ---------- */
function initDraggables() {
    const selector = [
        ".cloud",
        ".deco-burger", ".deco-fries", ".deco-heart-small",
        ".sad-tear",
        ".deco-item",
        ".btn",
        ".quick-btn",
        ".item-card"            // ← 新增：约会项目卡片也能拖~
    ].join(",");
    document.querySelectorAll(selector).forEach(makeDraggable);
}

/* ---------- 启动 ---------- */
window.addEventListener("DOMContentLoaded", () => {
    document.body.classList.add("show-refuse-btn");
    renderCategoryCards();   // ← 新增：先把三大品类的项目卡片渲染出来
    initFallingHearts();
    initDraggables();
    refreshConfirmButton();  // ← 初始：没选项目+时间，确认按钮禁用
});
