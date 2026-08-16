/* ================================================================
 * 情侣邀约网页 - 前端交互脚本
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

// 不同意按钮点击次数
let refuseCount = 0;
// 最多点击多少次不同意触发拒绝页
const MAX_REFUSE = 5;
// 当前选中的时间
let selectedTime = "";

/* ---------- 页面元素引用 ---------- */
const pages = {
    home: document.getElementById("page-home"),
    time: document.getElementById("page-time"),
    refuse: document.getElementById("page-refuse")
};

const btnAgree = document.getElementById("btn-agree");
const btnRefuse = document.getElementById("btn-refuse");
const refuseHint = document.getElementById("refuse-hint");
const btnConfirmTime = document.getElementById("btn-confirm-time");
const selectedTimeEl = document.getElementById("selected-time");
const quickBtns = document.querySelectorAll(".quick-btn");
const datePicker = document.getElementById("date-picker");
const timePicker = document.getElementById("time-picker");

/* ---------- 初始化：爱心飘落动画 ---------- */
function initFallingHearts() {
    const container = document.getElementById("hearts-container");
    const heartEmojis = ["❤️", "💖", "💕", "💗", "💓", "💝", "🌸"];

    // 每 600ms 生成一颗爱心
    setInterval(() => {
        const heart = document.createElement("span");
        heart.className = "falling-heart";
        heart.textContent = heartEmojis[Math.floor(Math.random() * heartEmojis.length)];

        // 随机水平位置
        heart.style.left = Math.random() * 100 + "%";
        // 随机大小
        const size = 14 + Math.random() * 22;
        heart.style.fontSize = size + "px";
        // 随机下落时长 4s ~ 8s
        const duration = 4 + Math.random() * 4;
        heart.style.animationDuration = duration + "s";
        // 随机透明度
        heart.style.opacity = 0.5 + Math.random() * 0.5;

        container.appendChild(heart);

        // 动画结束后移除DOM，避免内存泄漏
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
        // 回首页时把瞬移的按钮重置到初始位置
        resetRefuseButtonPosition();
    } else {
        document.body.classList.remove("show-refuse-btn");
    }

    // 延迟一下再加回来，制造过渡效果
    setTimeout(() => {
        pages[pageName].classList.add("active");
        // 滚动到顶部
        window.scrollTo({ top: 0, behavior: "smooth" });
    }, 50);
}

/* ---------- 重置不同意按钮到初始位置（取消飞行模式，回到卡片内部原位） ---------- */
function resetRefuseButtonPosition() {
    btnRefuse.classList.remove("moving", "is-flying");
    // 清除所有内联定位样式，回归 CSS 默认（absolute 在卡片内 top:90px）
    btnRefuse.style.top = "";
    btnRefuse.style.left = "";
    btnRefuse.style.right = "";
    btnRefuse.style.bottom = "";
    btnRefuse.style.width = "";
}

/* ---------- 提交数据到后端 ---------- */
async function submitResult(status, timeValue = "") {
    const payload = {
        status: status,                 // accept 或 refuse
        selectTime: timeValue,          // 选中时间，拒绝时为空
        visitTime: new Date().toLocaleString("zh-CN", {   // 浏览器当前时间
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
        // 即使提交失败也不影响页面逻辑（本地file://打开时会失败，属于正常）
        console.warn("[提交失败，不影响页面展示]", err);
    }
}

/* ---------- 不同意按钮：全屏随机瞬移 ---------- */
function moveRefuseButton() {
    // 第一次点击：进入"飞行模式"，从卡片内切换到 fixed 全屏定位
    if (!btnRefuse.classList.contains("is-flying")) {
        btnRefuse.classList.add("is-flying");
    }

    const vw = window.innerWidth;       // 视口宽
    const vh = window.innerHeight;      // 视口高

    // 按钮尺寸：视口宽度 - 左右各 16px 边距（大屏上限 448px）
    const btnW = Math.min(vw - 32, 448);
    const btnH = btnRefuse.offsetHeight || 64;

    // ===== 安全边距（重点：防止飞到浏览器地址栏/工具栏背后看不见）=====
    const SAFE_TOP = 90;     // 顶部至少留 90px（状态栏+地址栏）
    const SAFE_BOTTOM = 100; // 底部至少留 100px（键盘区/底部工具栏/iPhone home条）
    const SAFE_SIDE = 12;    // 左右各 12px，不贴边

    // 允许的 top / left 范围
    const minTop = SAFE_TOP;
    const maxTop  = Math.max(minTop + 10, vh - btnH - SAFE_BOTTOM);
    const minLeft = SAFE_SIDE;
    const maxLeft = Math.max(minLeft + 10, vw - btnW - SAFE_SIDE);

    // ===== 计算同意按钮的矩形，瞬移要避开（防止重叠找不到）=====
    const agreeRect = btnAgree.getBoundingClientRect();
    const AVOID_MARGIN = 16; // 和同意按钮至少保持 16px 距离

    function overlapsAgree(top, left) {
        // 不同意按钮矩形（视口坐标系）
        const rBtm = top + btnH;
        const rRight = left + btnW;
        // 同意按钮矩形，外扩 AVOID_MARGIN
        const aTop   = agreeRect.top - AVOID_MARGIN;
        const aBtm   = agreeRect.bottom + AVOID_MARGIN;
        const aLeft  = agreeRect.left - AVOID_MARGIN;
        const aRight = agreeRect.right + AVOID_MARGIN;
        // 矩形相交检测
        return !(rBtm < aTop || top > aBtm || (left + btnW) < aLeft || left > aRight);
    }

    // ===== 随机新位置，最多重试 8 次，保证不与同意按钮重叠 =====
    let newTop, newLeft;
    let tries = 0;
    do {
        newTop  = minTop  + Math.random() * (maxTop  - minTop);
        newLeft = minLeft + Math.random() * (maxLeft - minLeft);
        tries++;
    } while (tries < 8 && overlapsAgree(newTop, newLeft));

    // 启用过渡动画
    btnRefuse.classList.add("moving");

    // fixed 定位：top + left + width
    btnRefuse.style.top    = newTop  + "px";
    btnRefuse.style.left   = newLeft + "px";
    btnRefuse.style.right  = "auto";
    btnRefuse.style.bottom = "auto";
    btnRefuse.style.width  = btnW    + "px";

    setTimeout(() => btnRefuse.classList.remove("moving"), 320);
}

/* ---------- 首页：同意按钮 ---------- */
btnAgree.addEventListener("click", () => {
    // 按钮缩放反馈
    btnAgree.style.transform = "scale(0.9)";
    setTimeout(() => {
        btnAgree.style.transform = "";
        switchPage("time");
    }, 150);
});

/* ---------- 首页：不同意按钮 ---------- */
btnRefuse.addEventListener("click", (e) => {
    e.preventDefault();
    refuseCount++;

    // 更新提示
    const remain = MAX_REFUSE - refuseCount;
    if (remain > 0) {
        const tips = [
            `哼！就差 ${remain} 次机会啦~`,
            `被抓啦 😜 再点 ${remain} 次就真拒绝咯`,
            `哎呀~宝贝点了我 ${refuseCount} 次了`,
            `哈哈我闪！还剩 ${remain} 次哦 💨`,
            `宝贝别闹啦~ 💕 还能点 ${remain} 次`
        ];
        refuseHint.textContent = tips[Math.min(refuseCount - 1, tips.length - 1)];
        // 重新触发淡入动画
        refuseHint.style.animation = "none";
        void refuseHint.offsetWidth;
        refuseHint.style.animation = "";
    }

    if (refuseCount >= MAX_REFUSE) {
        // 达到上限，跳转拒绝页并提交
        setTimeout(() => {
            switchPage("refuse");
            submitResult("refuse", "");
        }, 200);
    } else {
        // 否则瞬移
        moveRefuseButton();
    }
});

/* ---------- 时间页：快捷选项 ---------- */
quickBtns.forEach(btn => {
    btn.addEventListener("click", () => {
        // 移除其他选中
        quickBtns.forEach(b => b.classList.remove("selected"));
        // 选中当前
        btn.classList.add("selected");
        // 清空自定义输入
        datePicker.value = "";
        timePicker.value = "";
        // 更新选中
        selectedTime = btn.dataset.time;
        selectedTimeEl.textContent = selectedTime;
    });
});

/* ---------- 时间页：自定义时间输入 ---------- */
function updateCustomTime() {
    const d = datePicker.value;
    const t = timePicker.value;
    if (d && t) {
        // 取消快捷选中
        quickBtns.forEach(b => b.classList.remove("selected"));
        // 格式化日期，转为中文友好格式
        const dateObj = new Date(d + "T" + t);
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, "0");
        const day = String(dateObj.getDate()).padStart(2, "0");
        const hh = String(dateObj.getHours()).padStart(2, "0");
        const mm = String(dateObj.getMinutes()).padStart(2, "0");
        selectedTime = `${y}年${m}月${day}日 ${hh}:${mm}`;
        selectedTimeEl.textContent = selectedTime;
    }
}

datePicker.addEventListener("change", updateCustomTime);
timePicker.addEventListener("change", updateCustomTime);

/* ---------- 时间页：设置date最小值为今天 ---------- */
(function setMinDate() {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, "0");
    const d = String(today.getDate()).padStart(2, "0");
    datePicker.min = `${y}-${m}-${d}`;
})();

/* ---------- 时间页：确认按钮 ---------- */
btnConfirmTime.addEventListener("click", () => {
    if (!selectedTime) {
        // 没选时间，抖动提示
        selectedTimeEl.style.color = "#FF3355";
        selectedTimeEl.textContent = "宝贝先选一个时间呀~🥺";
        setTimeout(() => {
            selectedTimeEl.style.color = "";
            selectedTimeEl.textContent = "还没选呢~";
        }, 1500);
        return;
    }

    // 按钮缩放反馈
    btnConfirmTime.style.transform = "scale(0.9) translateY(4px)";
    setTimeout(() => {
        btnConfirmTime.style.transform = "";
        // 提交数据
        submitResult("accept", selectedTime);
        // 视觉反馈（用 alert 太突兀，直接改按钮文字）
        btnConfirmTime.textContent = "好耶！出发啦 🎉💕";
        btnConfirmTime.disabled = true;
        // 2秒后给个可爱提示，保持在本页
        setTimeout(() => {
            alert("记录提交成功！宝贝我们到时候见哦~🍔💕");
        }, 300);
    }, 150);
});

/* ================================================================
 * 通用拖拽引擎（手指按住拖动 / 松手弹性回弹）
 * 适用：所有装饰表情 + 所有按钮
 * 修复点（针对"刷新第一下能拖/后面就拖不动/按住没反应"）：
 *   1) pointerdown 时直接置 el.style.animation = 'none'，
 *      防止 CSS @keyframes 的 transform 覆盖我们的 inline translate
 *      （之前只 animation-play-state:paused，关键帧 transform 仍在并抢优先级）
 *   2) html + body 双元素加 global-dragging（overflow:hidden + touch-action:none），
 *      pointermove 改为 passive:false + 真拖拽时 preventDefault，
 *      防止浏览器把拖拽手势判定成页面滚动，触发 pointercancel 中断。
 *   3) pointerdown 时读取当前 computed transform 写入 inline，
 *      解决"回弹期间再次按下会瞬移跳变"的问题；
 *      增加 window/全局级 pointerup pointercancel 兜底 cleanup，
 *      防止 setPointerCapture 在微信/部分安卓浏览器丢事件导致拖拽态残留。
 * ================================================================ */
const DRAG_CLICK_THRESHOLD = 5; // 移动多少像素才算"真拖拽"，不触发点击

function makeDraggable(el) {
    let startX = 0;
    let startY = 0;
    let dragging = false;
    let moved = false;
    let pointerId = null;

    // 保存原始 inline animation 值，松手时恢复
    let savedInlineAnim = "";

    /* ---------- 统一清理（幂等） ---------- */
    function cleanup(endReason) {
        if (!dragging && endReason !== "windowFallback") return;
        // 如果还是 dragging 状态，按 endDrag 流程走
        if (dragging) endDrag({ _fallback: true });
    }

    /* ---------- 结束拖拽 / 回弹 / 恢复动画 ---------- */
    function endDrag(e) {
        if (!dragging) return;
        dragging = false;

        try { if (pointerId != null) el.releasePointerCapture(pointerId); } catch (_) {}
        pointerId = null;

        el.classList.remove("is-dragging");
        document.body.classList.remove("global-dragging");
        document.documentElement.classList.remove("global-dragging");

        // 恢复 CSS 动画（从 pointerdown 时禁用状态回来）
        // 注意：先恢复 transform 空字符串触发回弹 transition，
        //       再恢复 animation，让"回弹"和"浮动动画"错开一点节奏不打架
        if (moved) {
            el.style.transform = "";         // ① 先触发弹性回弹（0.55s）
            el.__suppressNextClick = true;   // ② 吞掉紧接着的 click
            // ③ 动画稍后恢复，避免 transform 过渡期间被 keyframes 盖
            setTimeout(() => { el.style.animation = savedInlineAnim; }, 50);
        } else {
            // 没怎么动，当作点击：把 transform 和 animation 一起还原
            el.style.transform = "";
            el.style.animation = savedInlineAnim;
        }
        savedInlineAnim = "";

        // 兜底清理：无论任何路径都移除 window 级监听
        window.removeEventListener("pointerup", cleanup);
        window.removeEventListener("pointercancel", cleanup);
    }

    /* ---------- 按下 ---------- */
    el.addEventListener("pointerdown", (e) => {
        if (el.disabled) return;

        // ---- 修复 3：打断正在进行的回弹 transition，把当前视觉位置"钉住" ----
        const computed = window.getComputedStyle(el).transform;
        if (computed && computed !== "none") {
            el.style.transform = computed;
            // 强制 reflow 一下，确保 transition 真正打断
            void el.offsetWidth;
        }

        // ---- 修复 1：直接清空元素 animation 属性（关键帧 transform 就彻底消失了）----
        savedInlineAnim = el.style.animation || "";
        el.style.animation = "none";

        pointerId = e.pointerId;
        try { el.setPointerCapture(pointerId); } catch (_) {}

        startX = e.clientX;
        startY = e.clientY;
        dragging = true;
        moved = false;

        el.classList.add("is-dragging");
        // ---- 修复 2：html + body 双锁 ----
        document.body.classList.add("global-dragging");
        document.documentElement.classList.add("global-dragging");

        // ---- 兜底：window 级事件（防止 capture 丢失时 endDrag 不触发）----
        window.addEventListener("pointerup", cleanup, { once: true });
        window.addEventListener("pointercancel", cleanup, { once: true });
    }, { passive: false });

    /* ---------- 拖动 ---- passive:false 允许 preventDefault ---------- */
    el.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        // 超过阈值 → 真拖拽
        if (!moved && (Math.abs(dx) >= DRAG_CLICK_THRESHOLD || Math.abs(dy) >= DRAG_CLICK_THRESHOLD)) {
            moved = true;
        }

        // ---- 修复 2：真拖拽时明确告诉浏览器：不要做滚动！----
        if (moved && e.cancelable) {
            try { e.preventDefault(); } catch (_) {}
        }

        el.style.transform = `translate(${dx}px, ${dy}px)`;
    }, { passive: false });

    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);
    el.addEventListener("lostpointercapture", endDrag);

    // ----- 捕获阶段吞掉被判定为"拖拽松手"的 click -----
    el.addEventListener("click", (e) => {
        if (el.__suppressNextClick) {
            el.__suppressNextClick = false;
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            return false;
        }
    }, true); // capture = true：最先执行，确保挡掉其他 click 监听器
}

/* ---------- 初始化所有可拖拽元素 ---------- */
function initDraggables() {
    const selector = [
        ".cloud",
        ".deco-burger", ".deco-fries", ".deco-heart-small",
        ".sad-tear",
        ".deco-item",
        ".btn",
        ".quick-btn"
    ].join(",");
    document.querySelectorAll(selector).forEach(makeDraggable);
}

/* ---------- 启动 ---------- */
window.addEventListener("DOMContentLoaded", () => {
    // 默认首页：显示不同意按钮
    document.body.classList.add("show-refuse-btn");
    initFallingHearts();
    initDraggables();
});
