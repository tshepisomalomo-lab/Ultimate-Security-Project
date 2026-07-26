const DB = {
    get(key, fallback) {
        try {
            const data = localStorage.getItem(`sg_${key}`);
            return data ? JSON.parse(data) : fallback;
        } catch (e) { return fallback; }
    },
    set(key, value) {
        localStorage.setItem(`sg_${key}`, JSON.stringify(value));
    },
    remove(key) {
        localStorage.removeItem(`sg_${key}`);
    }
};

function hashPassword(str) {
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) + hash) + str.charCodeAt(i);
        hash = hash & hash;
    }
    return hash.toString(36);
}

function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function formatDate(date) {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(date) {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
        ' at ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('en-BW', { style: 'currency', currency: 'BWP', minimumFractionDigits: 2 }).format(amount || 0);
}

function parseDateInput(s) {
    if (!s) return null;
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
}

function toDateInput(d) {
    if (!d) return '';
    const dt = (d instanceof Date) ? d : new Date(d);
    return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
}

function isSameDay(a, b) {
    if (!a || !b) return false;
    const da = new Date(a), db = new Date(b);
    return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth() && da.getDate() === db.getDate();
}

function isWeekend(d) {
    const day = new Date(d).getDay();
    return day === 0 || day === 6;
}

function diffDays(a, b) {
    const ms = new Date(b) - new Date(a);
    return Math.round(ms / (1000 * 60 * 60 * 24)) + 1;
}

function showToast(msg, type = 'success') {
    const toast = document.getElementById('toast');
    toast.className = `toast ${type}`;
    toast.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3500);
}

const SHIFT_LABELS = {
    day: { label: 'Day Shift', time: '06:00 — 18:00', cls: 'shift-day', icon: '☀️' },
    night: { label: 'Night Shift', time: '18:00 — 06:00', cls: 'shift-night', icon: '🌙' },
    swing: { label: 'Swing Shift', time: '10:00 — 22:00', cls: 'shift-swing', icon: '🌇' },
    rotating: { label: 'Rotating', time: 'Variable', cls: 'shift-rotating', icon: '🔄' },
    off: { label: 'Off Day', time: 'Rest', cls: '', icon: '🛌' }
};

function shiftBadge(shift) {
    if (!shift || shift === 'off' || !SHIFT_LABELS[shift]) return '';
    const s = SHIFT_LABELS[shift];
    return `<span class="shift-tag ${s.cls}">${s.icon} ${s.label}</span>`;
}

function getDeviceInfo() {
    const ua = navigator.userAgent;
    const platform = navigator.platform || '';
    const screenRes = `${window.screen.width}x${window.screen.height}`;
    const lang = navigator.language || '';
    const vendor = navigator.vendor || '';
    const cookies = navigator.cookieEnabled ? 'Yes' : 'No';

    let os = 'Unknown OS';
    if (/Windows NT 10/.test(ua)) os = 'Windows 10/11';
    else if (/Windows NT 6/.test(ua)) os = 'Windows 7/8';
    else if (/Mac OS X/.test(ua)) os = 'macOS';
    else if (/Android/.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS';
    else if (/Linux/.test(ua)) os = 'Linux';

    let browser = 'Unknown Browser';
    if (/Edg\//.test(ua)) browser = 'Microsoft Edge';
    else if (/OPR\//.test(ua) || /Opera/.test(ua)) browser = 'Opera';
    else if (/Chrome\//.test(ua)) browser = 'Google Chrome';
    else if (/Firefox\//.test(ua)) browser = 'Mozilla Firefox';
    else if (/Safari\//.test(ua)) browser = 'Apple Safari';

    let deviceType = 'Desktop';
    if (/Android|iPhone|iPad|iPod|Mobile/.test(ua)) deviceType = /iPad|Tablet/.test(ua) ? 'Tablet' : 'Mobile';

    let fingerprint = '';
    const fingerprintSource = `${os}|${browser}|${screenRes}|${lang}|${vendor}|${platform}`;
    for (let i = 0; i < fingerprintSource.length; i++) {
        fingerprint = ((fingerprint << 5) - fingerprint + fingerprintSource.charCodeAt(i)) | 0;
    }
    const fp = 'FP-' + Math.abs(fingerprint).toString(36).toUpperCase().slice(0, 8);

    return {
        userAgent: ua,
        platform,
        os,
        browser,
        deviceType,
        screenResolution: screenRes,
        language: lang,
        vendor,
        cookiesEnabled: cookies,
        timestamp: Date.now(),
        fingerprint: fp
    };
}

const AppState = {
    currentView: 'dashboard',
    filterMonth: (function() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(),
    filterEmployeeId: null,
    calendarDate: new Date(),
    selectedEmployeeForTimesheet: null
};

const State = {
    auth() { return !!sessionStorage.getItem('sg_auth'); },
    login(password, recordAudit = true) {
        const stored = DB.get('admin_pass', null);
        if (!stored) return false;
        if (hashPassword(password) === stored) {
            sessionStorage.setItem('sg_auth', '1');
            if (recordAudit) this.recordLoginAudit(true);
            return true;
        } else {
            if (recordAudit) this.recordLoginAudit(false);
            return false;
        }
    },
    setup(password) {
        DB.set('admin_pass', hashPassword(password));
        sessionStorage.setItem('sg_auth', '1');
    },
    logout() { sessionStorage.removeItem('sg_auth'); },
    hasSetup() { return !!DB.get('admin_pass', null); },

    getLoginAudits() { return DB.get('login_audits', []); },
    saveLoginAudits(list) { DB.set('login_audits', list); },
    recordLoginAudit(success) {
        const device = getDeviceInfo();
        const audit = {
            id: uid(),
            success,
            username: 'Management',
            device,
            ip: 'N/A (Browser)',
            location: 'Local',
            timestamp: Date.now(),
            read: false
        };
        const list = this.getLoginAudits();
        list.push(audit);
        this.saveLoginAudits(list);
        try { this.dispatchLoginAlert(audit); } catch (e) {}
        return audit;
    },
    markAuditsRead() {
        const list = this.getLoginAudits().map(a => ({ ...a, read: true }));
        this.saveLoginAudits(list);
        updateAlertBadge();
    },
    getUnreadAuditCount() {
        return this.getLoginAudits().filter(a => a.read === false).length;
    },
    dispatchLoginAlert(audit) {
        const emails = (this.getAlertEmails() || []).filter(Boolean);
        const d = new Date(audit.timestamp);
        const statusText = audit.success
            ? '✅ Login was SUCCESSFUL (authorized)'
            : '❌ Login FAILED — incorrect password attempt';

        const subject = `[SECURITY ALERT] ${audit.success ? 'Successful' : 'FAILED'} Login to Management Portal`;
        const bodyPlain =
`Ultimate Security Management Portal — Login Alert
-------------------------------------------------

${statusText}

🔐 User: ${audit.username || 'Management'}
⏰ Date & Time: ${d.toLocaleString('en-GB')}
📱 Device Type: ${audit.device.deviceType}
🖥️  OS: ${audit.device.os}
🌐 Browser: ${audit.device.browser}
🖼️  Screen: ${audit.device.screenResolution}
🆔 Fingerprint: ${audit.device.fingerprint}
🌍 Language: ${audit.device.language}
🍪 Cookies: ${audit.device.cookiesEnabled}

If this was not you, change your admin password immediately in the Settings page of the portal.

-------------------------------------------------
Automated alert from Ultimate Security Management System`;

        if (this.isEmailJSAvailable()) {
            try {
                const cfg = this.getEmailJSConfig();
                if (typeof emailjs !== 'undefined') {
                    if (cfg.publicKey && !emailjs._config?.publicKey) {
                        try { emailjs.init({ publicKey: cfg.publicKey }); } catch (e) {}
                    }
                    const params = {
                        to_email: emails.join(','),
                        to_name: 'Ultimate Security Management',
                        from_name: 'Ultimate Security Portal',
                        subject: subject,
                        message: bodyPlain,
                        user: audit.username || 'Management',
                        status: audit.success ? 'SUCCESS' : 'FAILED',
                        datetime: d.toLocaleString('en-GB'),
                        device_type: audit.device.deviceType,
                        device_os: audit.device.os,
                        device_browser: audit.device.browser,
                        device_screen: audit.device.screenResolution,
                        fingerprint: audit.device.fingerprint,
                        reply_to: 'no-reply@ultimatesecurity.local'
                    };
                    emailjs.send(cfg.serviceId, cfg.templateId, params).then(
                        (result) => {
                            showToast(`📧 Login alert auto-sent to ${emails.length} recipient(s)`, 'success');
                        },
                        (err) => {
                            console.error('EmailJS send failed', err);
                            showToast('Auto-send failed, using fallback. Check EmailJS settings.', 'warning');
                            this._fallbackMailto(emails, subject, bodyPlain);
                        }
                    );
                    return;
                }
            } catch (e) {
                console.error('EmailJS error', e);
            }
        }

        this._fallbackMailto(emails, subject, bodyPlain);
    },
    _fallbackMailto(emails, subject, bodyPlain) {
        try {
            const mailtoUrl = `mailto:${emails.join(',')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyPlain)}`;
            if (emails.length > 0) {
                localStorage.setItem('sg_pending_alert_url', mailtoUrl);
            }
        } catch (e) {}
    },

    getAlertEmails() {
        const hardcoded = 'timmarumo@gmail.com';
        const stored = DB.get('alert_emails', []);
        const combined = [hardcoded, ...stored];
        return [...new Set(combined.filter(Boolean))];
    },
    saveAlertEmails(list) {
        const hardcoded = 'timmarumo@gmail.com';
        const filtered = list.filter(e => e && e.toLowerCase() !== hardcoded.toLowerCase());
        DB.set('alert_emails', filtered.filter(Boolean));
    },
    addAlertEmail(email) {
        if (!email || !email.trim()) return;
        const hardcoded = 'timmarumo@gmail.com';
        const clean = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) { throw new Error('Invalid email format'); }
        if (clean === hardcoded.toLowerCase()) { throw new Error('This email is always included automatically'); }
        const emails = DB.get('alert_emails', []);
        if (emails.includes(clean)) { throw new Error('Email already added'); }
        emails.push(clean);
        this.saveAlertEmails(emails);
    },
    removeAlertEmail(email) {
        const hardcoded = 'timmarumo@gmail.com';
        if (email && email.toLowerCase() === hardcoded.toLowerCase()) { throw new Error('Cannot remove the primary alert email'); }
        this.saveAlertEmails(this.getAlertEmails().filter(e => e !== email));
    },

    getEmailJSConfig() {
        return DB.get('emailjs_config', { publicKey: '', serviceId: '', templateId: '', enabled: false });
    },
    saveEmailJSConfig(cfg) {
        DB.set('emailjs_config', cfg);
    },
    isEmailJSAvailable() {
        try {
            const cfg = this.getEmailJSConfig();
            return cfg.enabled && cfg.publicKey && cfg.serviceId && cfg.templateId && typeof emailjs !== 'undefined';
        } catch (e) { return false; }
    },

    getEmployees() { return DB.get('employees', []); },
    saveEmployees(list) { DB.set('employees', list); },
    addEmployee(emp) {
        const list = this.getEmployees();
        list.push({
            id: uid(), createdAt: Date.now(), status: 'active',
            defaultShift: 'day',
            ...emp
        });
        this.saveEmployees(list);
    },
    updateEmployee(id, data) {
        const list = this.getEmployees();
        const idx = list.findIndex(e => e.id === id);
        if (idx >= 0) { list[idx] = { ...list[idx], ...data }; this.saveEmployees(list); }
    },
    deleteEmployee(id) {
        this.saveEmployees(this.getEmployees().filter(e => e.id !== id));
        this.saveTimesheets(this.getTimesheets().filter(t => t.employeeId !== id));
        this.saveLeaveRecords(this.getLeaveRecords().filter(l => l.employeeId !== id));
    },

    getTimesheets() { return DB.get('timesheets', []); },
    saveTimesheets(list) { DB.set('timesheets', list); },
    addTimesheet(entry) {
        const list = this.getTimesheets();
        const existing = list.find(t => t.employeeId === entry.employeeId && isSameDay(t.date, entry.date));
        if (existing) {
            Object.assign(existing, entry);
        } else {
            list.push({ id: uid(), ...entry });
        }
        this.saveTimesheets(list);
    },
    removeTimesheet(employeeId, date) {
        this.saveTimesheets(this.getTimesheets().filter(t => !(t.employeeId === employeeId && isSameDay(t.date, date))));
    },
    getShiftForDate(employeeId, date) {
        const t = this.getTimesheets().find(t => t.employeeId === employeeId && isSameDay(t.date, date) && t.shift);
        if (t && t.shift) return t.shift;
        const emp = this.getEmployees().find(e => e.id === employeeId);
        return emp?.defaultShift || 'day';
    },

    getLeaveRecords() { return DB.get('leave_records', []); },
    saveLeaveRecords(list) { DB.set('leave_records', list); },
    addLeaveRecord(rec) {
        const list = this.getLeaveRecords();
        list.push({ id: uid(), createdAt: Date.now(), status: 'approved', ...rec });
        this.saveLeaveRecords(list);
    },
    deleteLeaveRecord(id) {
        this.saveLeaveRecords(this.getLeaveRecords().filter(r => r.id !== id));
    },
    getHolidays() { return DB.get('holidays', []); },
    saveHolidays(list) { DB.set('holidays', list); },
    addHoliday(h) {
        const list = this.getHolidays();
        list.push({ id: uid(), ...h });
        this.saveHolidays(list);
    },
    deleteHoliday(id) {
        this.saveHolidays(this.getHolidays().filter(h => h.id !== id));
    },
    getPayrollRuns() { return DB.get('payroll_runs', []); },
    savePayrollRuns(list) { DB.set('payroll_runs', list); },
    addPayrollRun(run) {
        const list = this.getPayrollRuns();
        list.push({ id: uid(), createdAt: Date.now(), ...run });
        this.savePayrollRuns(list);
    },
    getDefaultDailyRate() { return DB.get('default_daily_rate', 150); },
    setDefaultDailyRate(r) { DB.set('default_daily_rate', Number(r) || 0); },
    changePassword(oldPass, newPass) {
        const stored = DB.get('admin_pass', null);
        if (!stored || hashPassword(oldPass) !== stored) return false;
        DB.set('admin_pass', hashPassword(newPass));
        return true;
    },

    getEmployeeLeaveDays(employeeId, year = new Date().getFullYear()) {
        const records = this.getLeaveRecords().filter(r => r.employeeId === employeeId);
        let annual = 0, sick = 0, unpaid = 0, paidLeave = 0;
        records.forEach(r => {
            const sd = new Date(r.startDate), ed = new Date(r.endDate);
            if (sd.getFullYear() !== year && ed.getFullYear() !== year) return;
            const yearStart = new Date(year, 0, 1), yearEnd = new Date(year, 11, 31);
            const effStart = sd < yearStart ? yearStart : sd;
            const effEnd = ed > yearEnd ? yearEnd : ed;
            if (effStart > effEnd) return;
            const days = diffDays(effStart, effEnd);
            if (r.type === 'annual') { annual += days; paidLeave += days; }
            else if (r.type === 'sick') { sick += days; paidLeave += days; }
            else if (r.type === 'unpaid') { unpaid += days; }
            else if (r.type === 'paid') { paidLeave += days; }
        });
        return { annual, sick, unpaid, paidLeave, total: annual + sick + unpaid };
    },
    getWorkedDaysInMonth(employeeId, monthDate) {
        const year = monthDate.getFullYear();
        const month = monthDate.getMonth();
        return this.getTimesheets().filter(t => {
            const d = new Date(t.date);
            return t.employeeId === employeeId && d.getFullYear() === year && d.getMonth() === month && t.isWorkDay !== false;
        });
    },
    getHolidaysInMonth(monthDate) {
        const year = monthDate.getFullYear();
        const month = monthDate.getMonth();
        return this.getHolidays().filter(h => {
            const d = new Date(h.date);
            return d.getFullYear() === year && d.getMonth() === month;
        });
    },
    isHoliday(date) {
        return this.getHolidays().some(h => isSameDay(h.date, date));
    },
    isOnLeave(employeeId, date) {
        return this.getLeaveRecords().some(r => {
            if (r.employeeId !== employeeId) return false;
            const d = new Date(date);
            const sd = new Date(r.startDate), ed = new Date(r.endDate);
            return d >= sd && d <= ed;
        });
    },
    getLeaveTypeOnDate(employeeId, date) {
        const r = this.getLeaveRecords().find(r => {
            if (r.employeeId !== employeeId) return false;
            const d = new Date(date);
            const sd = new Date(r.startDate), ed = new Date(r.endDate);
            return d >= sd && d <= ed;
        });
        return r ? r.type : null;
    },
    calculateMonthlyPay(employeeId, monthDate) {
        const emp = this.getEmployees().find(e => e.id === employeeId);
        if (!emp) return null;
        const dailyRate = Number(emp.dailyRate) || this.getDefaultDailyRate();
        const year = monthDate.getFullYear();
        const month = monthDate.getMonth();
        const lastDay = new Date(year, month + 1, 0);
        const daysInMonth = lastDay.getDate();

        let daysWorked = 0, workedEntries = [];
        this.getWorkedDaysInMonth(employeeId, monthDate).forEach(t => {
            daysWorked++;
            workedEntries.push(t);
        });

        const holidays = this.getHolidaysInMonth(monthDate);
        let paidHolidaysForEmp = 0;
        holidays.forEach(h => {
            if (h.type === 'paid') {
                const wasOnLeave = this.isOnLeave(employeeId, h.date);
                const hasWorkEntry = workedEntries.some(t => isSameDay(t.date, h.date));
                if (!wasOnLeave || hasWorkEntry) paidHolidaysForEmp++;
            }
        });

        let leaveDaysThisMonth = 0, unpaidLeaveThisMonth = 0;
        this.getLeaveRecords().filter(r => r.employeeId === employeeId).forEach(r => {
            const sd = new Date(r.startDate), ed = new Date(r.endDate);
            const mStart = new Date(year, month, 1), mEnd = new Date(year, month, daysInMonth);
            const effStart = sd < mStart ? mStart : sd;
            const effEnd = ed > mEnd ? mEnd : ed;
            if (effStart > effEnd) return;
            const days = diffDays(effStart, effEnd);
            if (r.type === 'unpaid') unpaidLeaveThisMonth += days;
            else leaveDaysThisMonth += days;
        });

        const workedHours = workedEntries.reduce((s, t) => s + (Number(t.hoursWorked) || 0), 0);
        const totalPayableDays = daysWorked + leaveDaysThisMonth + paidHolidaysForEmp;
        const totalPayable = totalPayableDays * dailyRate;

        return {
            employee: emp, dailyRate, daysWorked, workedHours,
            leaveDaysThisMonth, unpaidLeaveThisMonth, paidHolidays: paidHolidaysForEmp,
            totalPayableDays, totalPayable, workedEntries
        };
    }
};

const Modal = {
    open(title, bodyHtml, footerHtml = null, afterRender = null) {
        document.getElementById('modalTitle').textContent = title;
        document.getElementById('modalBody').innerHTML = bodyHtml;
        document.getElementById('modalFooter').innerHTML = footerHtml || '';
        document.getElementById('modal').classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        if (afterRender) setTimeout(afterRender, 10);
    },
    close() {
        document.getElementById('modal').classList.add('hidden');
        document.body.style.overflow = '';
    }
};

function exportCSV(filename, headers, rows) {
    const csv = [headers.join(','), ...rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
}

function updateAlertBadge() {
    const badge = document.getElementById('alertBadge');
    if (!badge) return;
    const count = State.getUnreadAuditCount();
    if (count > 0) {
        badge.textContent = count > 99 ? '99+' : String(count);
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

const Views = {
    dashboard() {
        const employees = State.getEmployees().filter(e => e.status === 'active');
        const totalEmployees = employees.length;
        const inactiveEmp = State.getEmployees().filter(e => e.status !== 'active').length;
        const holidays = State.getHolidays();
        const leaveRecords = State.getLeaveRecords();

        const now = new Date();
        const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const leaveThisMonth = leaveRecords.filter(r => {
            const sd = new Date(r.startDate), ed = new Date(r.endDate);
            const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            return sd <= end && ed >= thisMonth;
        }).length;

        let totalPayrollThisMonth = 0;
        employees.forEach(e => {
            const calc = State.calculateMonthlyPay(e.id, thisMonth);
            if (calc) totalPayrollThisMonth += calc.totalPayable;
        });

        const audits = State.getLoginAudits().slice(-5).reverse();
        const recentLeave = leaveRecords.slice(-5).reverse();
        const holidaysThisYear = holidays.filter(h => new Date(h.date).getFullYear() === now.getFullYear());

        const employeePayRows = employees.map(e => {
            const calc = State.calculateMonthlyPay(e.id, thisMonth);
            const shift = SHIFT_LABELS[e.defaultShift];
            return `
                <tr>
                    <td>
                        <strong>${e.name}</strong>
                        <div style="font-size:12px;color:var(--text-muted);margin-top:3px">
                            ${e.position || '-'} ${shift ? ` • <span class="shift-tag ${shift.cls}" style="font-size:10px;padding:1px 6px">${shift.icon} ${shift.label.split(' ')[0]}</span>` : ''}
                        </div>
                    </td>
                    <td>${formatCurrency(calc?.dailyRate || 0)}</td>
                    <td><span class="badge badge-success">${calc?.daysWorked || 0}</span></td>
                    <td><span class="badge badge-warning">${calc?.leaveDaysThisMonth || 0}</span></td>
                    <td><span class="badge badge-primary">${calc?.paidHolidays || 0}</span></td>
                    <td><strong style="color:var(--primary)">${formatCurrency(calc?.totalPayable || 0)}</strong></td>
                </tr>
            `;
        }).join('') || `<tr><td colspan="6" class="table-empty">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
            <div>No employees added yet. Add employees from the Employees section.</div>
        </td></tr>`;

        const alertRows = audits.length === 0 ? `<div class="table-empty" style="padding:20px"><div style="font-size:13px">No login activity yet.</div></div>` : audits.map(a => {
            const dv = a.device || {};
            return `
            <div class="alert-card ${a.success ? '' : 'unread'}">
                <div class="alert-icon">
                    ${a.success
                        ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#06b6d4" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'
                        : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
                    }
                </div>
                <div class="alert-content">
                    <div class="alert-title">${a.success ? '✅ Successful Login' : '⚠️ Failed Login Attempt'}</div>
                    <div class="alert-time">${formatDateTime(a.timestamp)} • ${a.username || 'Management'}</div>
                    <div style="display:flex;flex-wrap:wrap;gap:4px">
                        <span class="device-chip">${dv.deviceType || '?'}</span>
                        <span class="device-chip">${dv.os || '?'}</span>
                        <span class="device-chip">${dv.browser || '?'}</span>
                        <span class="device-chip" title="Device Fingerprint">${dv.fingerprint || 'FP?'}</span>
                    </div>
                </div>
            </div>`;
        }).join('');

        return `
            <div class="stats-grid">
                <div class="stat-card success">
                    <div class="stat-label">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                        Active Employees
                    </div>
                    <div class="stat-value">${totalEmployees}</div>
                    <div class="stat-sub">${inactiveEmp} inactive</div>
                </div>
                <div class="stat-card info">
                    <div class="stat-label">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/></svg>
                        Leave This Month
                    </div>
                    <div class="stat-value">${leaveThisMonth}</div>
                    <div class="stat-sub">records</div>
                </div>
                <div class="stat-card warning">
                    <div class="stat-label">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
                        Paid Holidays
                    </div>
                    <div class="stat-value">${holidaysThisYear.length}</div>
                    <div class="stat-sub">this year</div>
                </div>
                <div class="stat-card danger">
                    <div class="stat-label">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                        Projected Payroll
                    </div>
                    <div class="stat-value">${formatCurrency(totalPayrollThisMonth).split('.')[0]}</div>
                    <div class="stat-sub">this month</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <h2>Monthly Payroll Preview — ${thisMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2>
                    <div class="card-actions">
                        <button class="btn btn-primary btn-sm" onclick="switchView('payroll')">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
                            View Full Payroll
                        </button>
                    </div>
                </div>
                <div class="card-body" style="padding:0">
                    <div class="table-wrapper">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>Employee</th>
                                    <th>Daily Rate</th>
                                    <th>Days Worked</th>
                                    <th>Leave Days</th>
                                    <th>Holidays</th>
                                    <th>Gross Pay</th>
                                </tr>
                            </thead>
                            <tbody>${employeePayRows}</tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:22px">
                <div class="card">
                    <div class="card-header">
                        <h2>Recent Login Activity</h2>
                        <button class="btn btn-outline btn-sm" onclick="switchView('alerts')">View All</button>
                    </div>
                    <div class="card-body">${alertRows}</div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <h2>Recent Leave / Upcoming Holidays</h2>
                        <button class="btn btn-outline btn-sm" onclick="switchView('holidays')">Manage</button>
                    </div>
                    <div class="card-body" style="padding:0">
                        ${(() => {
                            const upcoming = holidays
                                .filter(h => new Date(h.date) >= new Date(now.getFullYear(), now.getMonth(), now.getDate()))
                                .sort((a,b) => new Date(a.date) - new Date(b.date))
                                .slice(0, 4);
                            let out = '';
                            if (recentLeave.length > 0) {
                                out += `<div style="padding:8px 18px;font-size:12px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;background:var(--bg)">Recent Leave</div>`;
                                out += `<table class="data-table"><tbody>
                                    ${recentLeave.slice(0, 3).map(r => {
                                        const emp = State.getEmployees().find(e => e.id === r.employeeId);
                                        const days = diffDays(r.startDate, r.endDate);
                                        const typeBadge = r.type === 'annual' ? 'badge-success' : r.type === 'sick' ? 'badge-warning' : r.type === 'unpaid' ? 'badge-danger' : 'badge-primary';
                                        return `<tr>
                                            <td style="font-size:13px">${emp?.name || 'Unknown'}</td>
                                            <td style="font-size:13px"><span class="badge ${typeBadge}">${r.type || '-'}</span></td>
                                            <td style="font-size:12px">${formatDate(r.startDate)} → ${formatDate(r.endDate)} (${days}d)</td>
                                        </tr>`;
                                    }).join('')}
                                </tbody></table>`;
                            }
                            if (upcoming.length > 0) {
                                out += `<div style="padding:8px 18px;font-size:12px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;background:var(--bg);border-top:1px solid var(--border)">Upcoming Holidays</div>`;
                                out += `<table class="data-table"><tbody>
                                    ${upcoming.map(h => `<tr>
                                        <td style="font-size:13px;font-weight:600">${h.name}</td>
                                        <td style="font-size:12px">${formatDate(h.date)}</td>
                                        <td style="font-size:12px"><span class="badge ${h.type === 'paid' ? 'badge-primary' : 'badge-secondary'}">${h.type}</span></td>
                                    </tr>`).join('')}
                                </tbody></table>`;
                            }
                            if (!out) return '<div class="table-empty"><div style="font-size:13px">No records yet.</div></div>';
                            return out;
                        })()}
                    </div>
                </div>
            </div>
        `;
    },

    employees() {
        const search = (window._empSearch || '').toLowerCase();
        let employees = State.getEmployees();
        if (search) {
            employees = employees.filter(e =>
                (e.name || '').toLowerCase().includes(search) ||
                (e.position || '').toLowerCase().includes(search) ||
                (e.phone || '').toLowerCase().includes(search)
            );
        }

        const rows = employees.map(e => {
            const statusBadge = e.status === 'active' ? 'badge-success' : 'badge-secondary';
            const thisMonth = new Date(); thisMonth.setDate(1);
            const calc = State.calculateMonthlyPay(e.id, thisMonth);
            const leave = State.getEmployeeLeaveDays(e.id);
            const shift = SHIFT_LABELS[e.defaultShift] || SHIFT_LABELS.day;
            return `
                <tr>
                    <td>
                        <div style="display:flex;align-items:center;gap:12px">
                            <div style="width:40px;height:40px;border-radius:10px;background:linear-gradient(135deg,var(--primary),var(--primary-light));color:white;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px">${(e.name || '?').split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase()}</div>
                            <div>
                                <div style="font-weight:600">${e.name || '-'}</div>
                                <div style="font-size:12px;color:var(--text-muted);display:flex;align-items:center;gap:6px;margin-top:2px">
                                    ${e.position || 'No position'}
                                    <span class="shift-tag ${shift.cls}" style="font-size:10px;padding:1px 6px">${shift.icon} ${shift.label}</span>
                                </div>
                            </div>
                        </div>
                    </td>
                    <td style="font-size:12px;color:var(--text-muted)">${e.phone || '-'}</td>
                    <td><strong>${formatCurrency(e.dailyRate || State.getDefaultDailyRate())}</strong></td>
                    <td style="font-size:12px">${formatDate(e.startDate) || '-'}</td>
                    <td><span class="badge ${statusBadge}">${e.status || 'active'}</span></td>
                    <td><span class="badge badge-warning">${leave.paidLeave}d</span></td>
                    <td><strong style="color:var(--primary)">${formatCurrency(calc?.totalPayable || 0)}</strong></td>
                    <td>
                        <div class="action-buttons">
                            <button class="action-btn view" onclick="openEmployeeCalendar('${e.id}')" title="Open Calendar" style="color:var(--success)">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                            </button>
                            <button class="action-btn view" onclick="ViewEmployee('${e.id}')" title="View">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                            </button>
                            <button class="action-btn edit" onclick="EditEmployee('${e.id}')" title="Edit">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                            </button>
                            <button class="action-btn delete" onclick="DeleteEmployee('${e.id}')" title="Delete">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        const shiftBreakdown = { day: 0, night: 0, swing: 0, rotating: 0 };
        State.getEmployees().forEach(e => { if (e.defaultShift in shiftBreakdown) shiftBreakdown[e.defaultShift]++; });

        return `
            <div class="stats-grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">
                ${['day','night','swing','rotating'].map(s => {
                    const info = SHIFT_LABELS[s];
                    return `<div class="stat-card ${s === 'night' ? 'info' : s === 'swing' ? 'warning' : s === 'rotating' ? 'danger' : 'success'}">
                        <div class="stat-label">${info.icon} ${info.label}s</div>
                        <div class="stat-value">${shiftBreakdown[s]}</div>
                        <div class="stat-sub">${info.time}</div>
                    </div>`;
                }).join('')}
            </div>
            <div class="card">
                <div class="card-header">
                    <h2>All Employees (${State.getEmployees().length})</h2>
                    <div class="card-actions">
                        <div class="search-bar">
                            <input type="text" placeholder="Search employees..." value="${window._empSearch || ''}" oninput="window._empSearch=this.value;renderView()">
                        </div>
                        <button class="btn btn-outline btn-sm" onclick="exportEmployeesCSV()">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                            Export CSV
                        </button>
                        <button class="btn btn-primary btn-sm" onclick="EditEmployee(null)">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                            Add Employee
                        </button>
                    </div>
                </div>
                <div class="card-body" style="padding:0">
                    ${rows ? `<div class="table-wrapper"><table class="data-table">
                        <thead><tr>
                            <th>Employee</th>
                            <th>Phone</th>
                            <th>Daily Rate</th>
                            <th>Start Date</th>
                            <th>Status</th>
                            <th>Leave (YTD)</th>
                            <th>This Month Pay</th>
                            <th></th>
                        </tr></thead>
                        <tbody>${rows}</tbody>
                    </table></div>` : `<div class="table-empty">
                        <svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/></svg>
                        <div style="font-size:16px;font-weight:600;margin-bottom:6px">No employees yet</div>
                        <div style="margin-bottom:16px">Get started by adding your first security guard or staff member.</div>
                        <button class="btn btn-primary" onclick="EditEmployee(null)">Add First Employee</button>
                    </div>`}
                </div>
            </div>
        `;
    },

    timesheets() {
        const employees = State.getEmployees().filter(e => e.status === 'active');
        const empId = AppState.selectedEmployeeForTimesheet || employees[0]?.id;
        const emp = employees.find(e => e.id === empId) || State.getEmployees().find(e => e.id === empId);
        const calDate = AppState.calendarDate;
        const year = calDate.getFullYear(), month = calDate.getMonth();
        const first = new Date(year, month, 1);
        const last = new Date(year, month + 1, 0);
        const firstDay = first.getDay();
        const daysInMonth = last.getDate();
        const today = new Date(); today.setHours(0,0,0,0);

        const headers = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        let cells = '';
        for (let i = 0; i < firstDay; i++) cells += '<div class="calendar-day empty"></div>';

        const timesheets = emp ? State.getTimesheets().filter(t => t.employeeId === empId) : [];
        const hasTimesheet = (date) => timesheets.some(t => isSameDay(t.date, date));
        const getTimesheet = (date) => timesheets.find(t => isSameDay(t.date, date));
        const defaultShift = emp?.defaultShift || 'day';

        for (let d = 1; d <= daysInMonth; d++) {
            const dt = new Date(year, month, d);
            const worked = hasTimesheet(dt);
            const onLeave = emp ? State.isOnLeave(empId, dt) : false;
            const leaveType = emp ? State.getLeaveTypeOnDate(empId, dt) : null;
            const holiday = State.isHoliday(dt);
            const isToday = dt.getTime() === today.getTime();
            const weekend = isWeekend(dt);
            const tsEntry = getTimesheet(dt);
            const shift = (tsEntry && tsEntry.shift) || defaultShift;
            const shiftInfo = SHIFT_LABELS[shift] || SHIFT_LABELS.day;

            let cls = 'calendar-day';
            let contentLabel = `<div style="font-weight:700">${d}</div>`;

            if (worked) { cls += ' worked'; contentLabel += `<div class="shift-indicator" style="background:rgba(255,255,255,0.6);color:${shift === 'night' ? '#1e293b' : 'currentColor'}">${shiftInfo.icon} ${shiftInfo.label.split(' ')[0]}</div>`; }
            else if (holiday) { cls += ' holiday'; contentLabel += `<div style="font-size:10px;margin-top:2px">Holiday</div>`; }
            else if (onLeave) { cls += ' leave'; contentLabel += `<div style="font-size:10px;margin-top:2px">${leaveType || 'leave'}</div>`; }
            else {
                contentLabel += `<div class="shift-indicator ${shiftInfo.cls}" style="opacity:0.85">${shiftInfo.icon} ${shiftInfo.label.split(' ')[0]}</div>`;
            }
            if (isToday) cls += ' today';

            cells += `<div class="${cls}" title="${formatDate(dt)} — ${shiftInfo.label} (${shiftInfo.time})" onclick="openTimesheetDayModal('${empId}', ${year}, ${month}, ${d})">${contentLabel}</div>`;
        }

        const summary = emp ? State.calculateMonthlyPay(empId, new Date(year, month, 1)) : null;
        const calendarHeader = calDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
        const empShift = SHIFT_LABELS[emp?.defaultShift] || SHIFT_LABELS.day;

        return `
            <div class="card">
                <div class="card-header">
                    <h2>Timesheet Calendar</h2>
                    <div class="card-actions">
                        <select class="form-select" style="width:260px;padding:8px 12px" onchange="AppState.selectedEmployeeForTimesheet=this.value;AppState.calendarDate=new Date();renderView()">
                            ${employees.length === 0 ? '<option value="">Add employees first</option>' :
                            employees.map(e => {
                                const s = SHIFT_LABELS[e.defaultShift] || SHIFT_LABELS.day;
                                return `<option value="${e.id}" ${e.id === empId ? 'selected' : ''}>${e.name}${e.position ? ' - ' + e.position : ''} (${s.icon} ${s.label.split(' ')[0]})</option>`;
                            }).join('')}
                        </select>
                        <button class="btn btn-warning btn-sm" onclick="openShiftAssignmentModal('${empId}')">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 1v6m0 10v6M4.22 4.22l4.24 4.24m7.08 7.08l4.24 4.24M1 12h6m10 0h6M4.22 19.78l4.24-4.24m7.08-7.08l4.24-4.24"/></svg>
                            Assign Shifts
                        </button>
                        <button class="btn btn-primary btn-sm" onclick="bulkMarkMonth()">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                            Bulk Mark Worked
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    ${!emp ? '<div class="table-empty"><svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg><div>Please add employees first to record timesheets.</div></div>' :
                    `<div>
                        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:14px;padding:12px 14px;background:linear-gradient(135deg,#eff6ff,#dbeafe);border-radius:var(--radius)">
                            <div style="width:48px;height:48px;border-radius:12px;background:linear-gradient(135deg,var(--primary),var(--primary-light));color:white;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:16px">${(emp.name || '?').split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase()}</div>
                            <div style="flex:1;min-width:200px">
                                <div style="font-weight:700;font-size:15px">${emp.name}</div>
                                <div style="font-size:12px;color:var(--text-muted);display:flex;align-items:center;gap:8px;margin-top:2px">
                                    ${emp.position || 'Staff'}
                                    ${shiftBadge(emp.defaultShift)}
                                    <span style="color:var(--primary);font-weight:600">${formatCurrency(Number(emp.dailyRate) || State.getDefaultDailyRate())}/day</span>
                                </div>
                            </div>
                            <div style="font-size:12px">
                                <span class="legend-item" style="background:white"><span style="width:10px;height:10px;background:#d1fae5;border-radius:3px"></span> Worked</span>
                                <span class="legend-item" style="background:white"><span style="width:10px;height:10px;background:#fef3c7;border-radius:3px"></span> Leave</span>
                                <span class="legend-item" style="background:white"><span style="width:10px;height:10px;background:#dbeafe;border-radius:3px"></span> Holiday</span>
                                <span class="legend-item" style="background:white;border:2px solid var(--primary-light)"></span> Today</span>
                            </div>
                        </div>
                        <div class="calendar-nav">
                            <h3>${calendarHeader} — ${empShift.icon} ${empShift.label} (${empShift.time})</h3>
                            <div class="calendar-nav-btns">
                                <button class="btn btn-outline btn-sm" onclick="AppState.calendarDate=new Date(${year}, ${month}-1, 1);renderView()">← Prev</button>
                                <button class="btn btn-outline btn-sm" onclick="AppState.calendarDate=new Date();renderView()">Today</button>
                                <button class="btn btn-outline btn-sm" onclick="AppState.calendarDate=new Date(${year}, ${month}+1, 1);renderView()">Next →</button>
                            </div>
                        </div>
                        <div class="calendar-grid">
                            ${headers.map(h => `<div class="calendar-header">${h}</div>`).join('')}
                            ${cells}
                        </div>
                        <div class="employee-summary" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">
                            <div class="summary-item"><div class="summary-label">Default Shift</div><div>${shiftBadge(emp.defaultShift) || '-'}</div></div>
                            <div class="summary-item"><div class="summary-label">Daily Rate</div><div class="summary-value small">${formatCurrency(summary?.dailyRate || 0)}</div></div>
                            <div class="summary-item"><div class="summary-label">Days Worked</div><div class="summary-value" style="color:var(--success)">${summary?.daysWorked || 0}</div></div>
                            <div class="summary-item"><div class="summary-label">Hours Logged</div><div class="summary-value small">${summary?.workedHours || 0}h</div></div>
                            <div class="summary-item"><div class="summary-label">Paid Leave Days</div><div class="summary-value" style="color:var(--warning)">${summary?.leaveDaysThisMonth || 0}</div></div>
                            <div class="summary-item"><div class="summary-label">Paid Holidays</div><div class="summary-value" style="color:var(--primary)">${summary?.paidHolidays || 0}</div></div>
                            <div class="summary-item" style="grid-column:span 1;background:linear-gradient(135deg,#1e3a8a,#3b82f6);color:white;border-radius:var(--radius)">
                                <div class="summary-label" style="color:rgba(255,255,255,0.85)">Gross Pay This Month</div>
                                <div class="summary-value" style="color:white">${formatCurrency(summary?.totalPayable || 0)}</div>
                            </div>
                        </div>
                    </div>`}
                </div>
            </div>
        `;
    },

    leave() {
        const records = State.getLeaveRecords().slice().sort((a,b) => new Date(b.startDate) - new Date(a.startDate));
        const employees = State.getEmployees();
        const typeLabels = { annual: 'Annual Leave', sick: 'Sick Leave', unpaid: 'Unpaid Leave', paid: 'Paid Leave' };
        const typeBadges = { annual: 'badge-success', sick: 'badge-warning', unpaid: 'badge-danger', paid: 'badge-primary' };

        const annualLeave = records.filter(r => r.type === 'annual').reduce((s,r) => s + diffDays(r.startDate, r.endDate), 0);
        const sickLeave = records.filter(r => r.type === 'sick').reduce((s,r) => s + diffDays(r.startDate, r.endDate), 0);
        const unpaidLeave = records.filter(r => r.type === 'unpaid').reduce((s,r) => s + diffDays(r.startDate, r.endDate), 0);

        const rows = records.map(r => {
            const emp = employees.find(e => e.id === r.employeeId);
            const days = diffDays(r.startDate, r.endDate);
            const empShift = emp?.defaultShift ? SHIFT_LABELS[emp.defaultShift] : null;
            return `
                <tr>
                    <td>
                        ${emp?.name || '<em>Deleted employee</em>'}
                        ${empShift ? `<div style="font-size:10px;margin-top:2px"><span class="shift-tag ${empShift.cls}" style="font-size:9px;padding:1px 5px">${empShift.icon} ${empShift.label.split(' ')[0]}</span></div>` : ''}
                    </td>
                    <td><span class="badge ${typeBadges[r.type] || 'badge-secondary'}">${typeLabels[r.type] || r.type}</span></td>
                    <td style="font-size:13px">${formatDate(r.startDate)}</td>
                    <td style="font-size:13px">${formatDate(r.endDate)}</td>
                    <td><strong>${days}</strong> day${days>1?'s':''}</td>
                    <td style="font-size:13px;color:var(--text-muted)">${r.reason || '-'}</td>
                    <td><div class="action-buttons">
                        <button class="action-btn delete" onclick="deleteLeaveRecord('${r.id}')" title="Delete">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                        </button>
                    </div></td>
                </tr>
            `;
        }).join('');

        return `
            <div class="stats-grid">
                <div class="stat-card success">
                    <div class="stat-label">Annual Leave Taken (All Time)</div>
                    <div class="stat-value">${annualLeave}</div>
                    <div class="stat-sub">days</div>
                </div>
                <div class="stat-card warning">
                    <div class="stat-label">Sick Leave Taken</div>
                    <div class="stat-value">${sickLeave}</div>
                    <div class="stat-sub">days</div>
                </div>
                <div class="stat-card danger">
                    <div class="stat-label">Unpaid Leave / Off Days</div>
                    <div class="stat-value">${unpaidLeave}</div>
                    <div class="stat-sub">days</div>
                </div>
            </div>
            <div class="card">
                <div class="card-header">
                    <h2>Leave & Off Day Records (${records.length})</h2>
                    <button class="btn btn-primary btn-sm" onclick="addLeaveModal()">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        Record Leave
                    </button>
                </div>
                <div class="card-body" style="padding:0">
                    ${rows ? `<div class="table-wrapper"><table class="data-table">
                        <thead><tr>
                            <th>Employee</th>
                            <th>Type</th>
                            <th>From</th>
                            <th>To</th>
                            <th>Duration</th>
                            <th>Reason</th>
                            <th></th>
                        </tr></thead>
                        <tbody>${rows}</tbody>
                    </table></div>` : `<div class="table-empty">
                        <svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/></svg>
                        <div style="font-size:16px;font-weight:600;margin-bottom:6px">No leave records yet</div>
                        <div>Record annual leave, sick leave, or unpaid off days for employees.</div>
                    </div>`}
                </div>
            </div>
        `;
    },

    holidays() {
        const holidays = State.getHolidays().slice().sort((a,b) => new Date(a.date) - new Date(b.date));
        const currentYear = new Date().getFullYear();
        const thisYear = holidays.filter(h => new Date(h.date).getFullYear() === currentYear);
        const paidCount = thisYear.filter(h => h.type === 'paid').length;
        const unpaidCount = thisYear.length - paidCount;

        const rows = holidays.map(h => `
            <tr>
                <td style="font-weight:600">${h.name}</td>
                <td>${formatDate(h.date)}</td>
                <td>${new Date(h.date).getFullYear()}</td>
                <td><span class="badge ${h.type === 'paid' ? 'badge-primary' : 'badge-secondary'}">${h.type || 'paid'}</span></td>
                <td><div class="action-buttons">
                    <button class="action-btn delete" onclick="deleteHoliday('${h.id}')" title="Delete">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                </div></td>
            </tr>
        `).join('');

        return `
            <div class="stats-grid">
                <div class="stat-card primary">
                    <div class="stat-label">Holidays in ${currentYear}</div>
                    <div class="stat-value">${thisYear.length}</div>
                    <div class="stat-sub">total this year</div>
                </div>
                <div class="stat-card info">
                    <div class="stat-label">Paid Holidays</div>
                    <div class="stat-value">${paidCount}</div>
                    <div class="stat-sub">counted in payroll</div>
                </div>
                <div class="stat-card warning">
                    <div class="stat-label">Unpaid/Observance</div>
                    <div class="stat-value">${unpaidCount}</div>
                    <div class="stat-sub">not paid</div>
                </div>
            </div>
            <div class="card">
                <div class="card-header">
                    <h2>Company Holidays (${holidays.length})</h2>
                    <button class="btn btn-primary btn-sm" onclick="addHolidayModal()">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        Add Holiday
                    </button>
                </div>
                <div class="card-body" style="padding:0">
                    ${rows ? `<div class="table-wrapper"><table class="data-table">
                        <thead><tr>
                            <th>Holiday Name</th>
                            <th>Date</th>
                            <th>Year</th>
                            <th>Type</th>
                            <th></th>
                        </tr></thead>
                        <tbody>${rows}</tbody>
                    </table></div>` : `<div class="table-empty">
                        <svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
                        <div style="font-size:16px;font-weight:600;margin-bottom:6px">No holidays set up yet</div>
                        <div style="margin-bottom:16px">Add public holidays and company-wide off days. Paid holidays are automatically included in payroll.</div>
                        <button class="btn btn-primary" onclick="addHolidayModal()">Add First Holiday</button>
                    </div>`}
                </div>
            </div>
        `;
    },

    payroll() {
        const now = new Date();
        const monthDate = AppState.filterMonth;
        const year = monthDate.getFullYear(), month = monthDate.getMonth();
        const monthName = monthDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

        const employees = State.getEmployees();
        const calculations = employees.map(e => ({
            employee: e,
            calc: State.calculateMonthlyPay(e.id, monthDate)
        }));

        const totalGross = calculations.reduce((s, c) => s + (c.calc?.totalPayable || 0), 0);
        const totalWorkedDays = calculations.reduce((s, c) => s + (c.calc?.daysWorked || 0), 0);
        const totalLeaveDays = calculations.reduce((s, c) => s + (c.calc?.leaveDaysThisMonth || 0), 0);
        const totalHolidays = calculations.reduce((s, c) => s + (c.calc?.paidHolidays || 0), 0);
        const activeCount = calculations.filter(c => c.calc && (c.calc.daysWorked + c.calc.leaveDaysThisMonth + c.calc.paidHolidays > 0)).length;

        const rows = calculations.map(c => {
            const e = c.employee, calc = c.calc;
            const shift = SHIFT_LABELS[e.defaultShift] || SHIFT_LABELS.day;
            return `
                <tr>
                    <td>
                        <strong>${e.name}</strong>
                        <div style="font-size:12px;color:var(--text-muted);margin-top:2px">
                            ${e.position || '-'} • <span class="shift-tag ${shift.cls}" style="font-size:10px;padding:1px 5px">${shift.icon}</span>
                        </div>
                    </td>
                    <td>${formatCurrency(calc?.dailyRate || 0)}</td>
                    <td><span class="badge badge-success">${calc?.daysWorked || 0}</span></td>
                    <td><span class="badge badge-warning">${calc?.leaveDaysThisMonth || 0}</span></td>
                    <td><span class="badge badge-danger">${calc?.unpaidLeaveThisMonth || 0}</span></td>
                    <td><span class="badge badge-primary">${calc?.paidHolidays || 0}</span></td>
                    <td><strong>${calc?.totalPayableDays || 0}</strong></td>
                    <td><strong style="color:var(--primary);font-size:15px">${formatCurrency(calc?.totalPayable || 0)}</strong></td>
                </tr>
            `;
        }).join('') || `<tr><td colspan="8" class="table-empty"><div>No employees.</div></td></tr>`;

        return `
            <div class="payroll-summary">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;flex-wrap:wrap;gap:12px">
                    <div>
                        <div style="font-size:13px;opacity:0.8;margin-bottom:4px">Payroll Period</div>
                        <div style="font-size:22px;font-weight:700">${monthName}</div>
                    </div>
                    <div class="filter-row">
                        <select class="form-select" style="width:140px;padding:9px 12px;background:rgba(255,255,255,0.15);color:white;border:1px solid rgba(255,255,255,0.3)" onchange="changePayrollMonth(this.value)">
                            ${[0,1,2,3,4,5,6,7,8,9,10,11].map(m => {
                                const d = new Date(year, m, 1);
                                return `<option value="${year}-${String(m+1).padStart(2,'0')}" ${m === month ? 'selected' : ''} style="color:black">${d.toLocaleDateString('en-GB',{month:'short'})}</option>`;
                            }).join('')}
                        </select>
                        <select class="form-select" style="width:110px;padding:9px 12px;background:rgba(255,255,255,0.15);color:white;border:1px solid rgba(255,255,255,0.3)" onchange="changePayrollYear(this.value)">
                            ${[now.getFullYear()-1, now.getFullYear(), now.getFullYear()+1].map(y => `<option value="${y}" ${y===year?'selected':''} style="color:black">${y}</option>`).join('')}
                        </select>
                    </div>
                </div>
                <div class="payroll-summary-grid">
                    <div><div class="payroll-stat-label">Employees Paid</div><div class="payroll-stat-value">${activeCount} / ${employees.length}</div></div>
                    <div><div class="payroll-stat-label">Total Worked Days</div><div class="payroll-stat-value">${totalWorkedDays}</div></div>
                    <div><div class="payroll-stat-label">Leave Days Paid</div><div class="payroll-stat-value">${totalLeaveDays}</div></div>
                    <div><div class="payroll-stat-label">Holidays Paid</div><div class="payroll-stat-value">${totalHolidays}</div></div>
                    <div><div class="payroll-stat-label">Total Gross Pay</div><div class="payroll-stat-value">${formatCurrency(totalGross)}</div></div>
                </div>
            </div>
            <div class="card">
                <div class="card-header">
                    <h2>Payroll Details — ${monthName}</h2>
                    <div class="card-actions">
                        <button class="btn btn-outline btn-sm" onclick="exportPayrollCSV('${year}-${String(month+1).padStart(2,'0')}')">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                            Export CSV
                        </button>
                        <button class="btn btn-success btn-sm" onclick="finalizePayroll('${year}','${month}')">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                            Finalize & Save
                        </button>
                    </div>
                </div>
                <div class="card-body" style="padding:0">
                    <div class="table-wrapper">
                        <table class="data-table">
                            <thead><tr>
                                <th>Employee</th>
                                <th>Daily Rate</th>
                                <th>Worked</th>
                                <th>Paid Leave</th>
                                <th>Unpaid Leave</th>
                                <th>Holidays</th>
                                <th>Payable Days</th>
                                <th>Gross Pay</th>
                            </tr></thead>
                            <tbody>${rows}</tbody>
                            ${employees.length > 0 ? `<tfoot><tr style="background:var(--bg);font-weight:700">
                                <td colspan="6" style="padding:14px 18px;text-align:right">TOTAL GROSS</td>
                                <td style="padding:14px 18px">${calculations.reduce((s,c)=>s+(c.calc?.totalPayableDays||0),0)}</td>
                                <td style="padding:14px 18px;color:var(--primary);font-size:16px">${formatCurrency(totalGross)}</td>
                            </tr></tfoot>` : ''}
                        </table>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2>Previous Payroll Runs</h2></div>
                <div class="card-body" style="padding:0">
                    ${(() => {
                        const runs = State.getPayrollRuns().slice().sort((a,b) => b.createdAt - a.createdAt).slice(0, 8);
                        if (runs.length === 0) return '<div class="table-empty"><div style="font-size:14px;color:var(--text-muted)">No finalized payrolls yet. Finalize a payroll to see history here.</div></div>';
                        return `<table class="data-table">
                            <thead><tr><th>Period</th><th>Date Finalized</th><th>Employees</th><th>Total Amount</th></tr></thead>
                            <tbody>${runs.map(r => `<tr>
                                <td><strong>${r.monthName || new Date(r.year, r.month, 1).toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</strong></td>
                                <td>${formatDate(r.createdAt)}</td>
                                <td>${r.employeeCount || r.details?.length || 0}</td>
                                <td><strong style="color:var(--primary)">${formatCurrency(r.totalAmount || 0)}</strong></td>
                            </tr>`).join('')}</tbody>
                        </table>`;
                    })()}
                </div>
            </div>
        `;
    },

    reports() {
        const now = new Date();
        const employees = State.getEmployees().filter(e => e.status === 'active');
        const currentYear = now.getFullYear();

        const monthlyData = [];
        for (let m = 0; m < 12; m++) {
            const d = new Date(currentYear, m, 1);
            let total = 0, worked = 0;
            State.getEmployees().forEach(e => {
                const c = State.calculateMonthlyPay(e.id, d);
                total += c?.totalPayable || 0;
                worked += c?.daysWorked || 0;
            });
            monthlyData.push({ month: d, total, worked });
        }
        const maxTotal = Math.max(...monthlyData.map(d => d.total), 1);
        const maxWorked = Math.max(...monthlyData.map(d => d.worked), 1);

        return `
            <div class="card">
                <div class="card-header">
                    <h2>Annual Payroll Overview — ${currentYear}</h2>
                    <div class="card-actions">
                        <span style="font-size:13px;color:var(--text-muted)">Total Year: <strong style="color:var(--primary);font-size:15px">${formatCurrency(monthlyData.reduce((s,d)=>s+d.total,0))}</strong></span>
                    </div>
                </div>
                <div class="card-body">
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:30px">
                        <div>
                            <h3 style="font-size:14px;color:var(--text-muted);margin-bottom:14px">Monthly Payroll Amount</h3>
                            <div style="display:flex;flex-direction:column;gap:10px">
                                ${monthlyData.map(d => {
                                    const pct = (d.total / maxTotal) * 100;
                                    return `<div>
                                        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
                                            <span>${d.month.toLocaleDateString('en-GB',{month:'short'})}</span>
                                            <span style="font-weight:600;color:var(--primary)">${formatCurrency(d.total).split('.')[0]}</span>
                                        </div>
                                        <div class="progress-bar" style="height:20px;border-radius:6px">
                                            <div class="progress-fill" style="width:${pct}%;background:linear-gradient(90deg,var(--primary),var(--primary-light))"></div>
                                        </div>
                                    </div>`;
                                }).join('')}
                            </div>
                        </div>
                        <div>
                            <h3 style="font-size:14px;color:var(--text-muted);margin-bottom:14px">Total Work Days per Month</h3>
                            <div style="display:flex;flex-direction:column;gap:10px">
                                ${monthlyData.map(d => {
                                    const pct = (d.worked / maxWorked) * 100;
                                    return `<div>
                                        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">
                                            <span>${d.month.toLocaleDateString('en-GB',{month:'short'})}</span>
                                            <span style="font-weight:600;color:var(--success)">${d.worked} days</span>
                                        </div>
                                        <div class="progress-bar" style="height:20px;border-radius:6px">
                                            <div class="progress-fill" style="width:${pct}%;background:linear-gradient(90deg,var(--success),#34d399)"></div>
                                        </div>
                                    </div>`;
                                }).join('')}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2>Employee Performance Snapshot — YTD ${currentYear}</h2></div>
                <div class="card-body" style="padding:0">
                    ${employees.length === 0 ? '<div class="table-empty"><div>No active employees.</div></div>' :
                    `<div class="table-wrapper"><table class="data-table">
                        <thead><tr>
                            <th>Employee</th>
                            <th>Shift</th>
                            <th>Total Worked Days</th>
                            <th>Total Hours</th>
                            <th>Leave Days Taken</th>
                            <th>Unpaid Days</th>
                            <th>YTD Earnings</th>
                            <th>Reliability</th>
                        </tr></thead>
                        <tbody>${employees.map(e => {
                            let worked = 0, hours = 0;
                            for (let m = 0; m < 12; m++) {
                                const c = State.calculateMonthlyPay(e.id, new Date(currentYear, m, 1));
                                worked += c?.daysWorked || 0;
                                hours += c?.workedHours || 0;
                            }
                            const leave = State.getEmployeeLeaveDays(e.id, currentYear);
                            const ytdPay = worked * (Number(e.dailyRate) || State.getDefaultDailyRate()) + leave.annual * (Number(e.dailyRate) || State.getDefaultDailyRate()) + leave.sick * (Number(e.dailyRate) || State.getDefaultDailyRate());
                            const maxPossible = 260;
                            const reliability = Math.min(100, Math.round((worked / maxPossible) * 100));
                            const relColor = reliability >= 85 ? 'var(--success)' : reliability >= 70 ? 'var(--warning)' : 'var(--danger)';
                            const shift = SHIFT_LABELS[e.defaultShift] || SHIFT_LABELS.day;
                            return `<tr>
                                <td><strong>${e.name}</strong></td>
                                <td>${shiftBadge(e.defaultShift) || '-'}</td>
                                <td><span class="badge badge-success">${worked}</span></td>
                                <td>${hours}h</td>
                                <td><span class="badge badge-warning">${leave.annual + leave.sick}</span></td>
                                <td><span class="badge badge-danger">${leave.unpaid}</span></td>
                                <td><strong style="color:var(--primary)">${formatCurrency(ytdPay)}</strong></td>
                                <td style="min-width:160px">
                                    <div style="display:flex;align-items:center;gap:8px">
                                        <div class="progress-bar" style="flex:1;height:8px">
                                            <div class="progress-fill" style="width:${reliability}%;background:${relColor}"></div>
                                        </div>
                                        <span style="font-size:13px;font-weight:600;color:${relColor}">${reliability}%</span>
                                    </div>
                                </td>
                            </tr>`;
                        }).join('')}</tbody>
                    </table></div>`}
                </div>
            </div>
        `;
    },

    alerts() {
        const audits = State.getLoginAudits().slice().sort((a, b) => b.timestamp - a.timestamp);
        State.markAuditsRead();
        const emails = State.getAlertEmails();
        const success = audits.filter(a => a.success).length;
        const failed = audits.filter(a => !a.success).length;
        const last7Days = audits.filter(a => Date.now() - a.timestamp < 7 * 86400000).length;

        const auditRows = audits.length === 0 ? `<tr><td colspan="7" class="table-empty">
            <svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            <div style="font-size:16px;font-weight:600;margin-bottom:4px">No login activity yet</div>
            <div style="font-size:13px;color:var(--text-muted)">Every login (success or failed) will appear here with device details.</div>
        </td></tr>` : audits.map(a => {
            const dv = a.device || {};
            return `<tr>
                <td><span class="badge ${a.success ? 'badge-success' : 'badge-danger'}">${a.success ? '✅ Success' : '❌ Failed'}</span></td>
                <td style="font-weight:600">${a.username || 'Management'}</td>
                <td>${formatDateTime(a.timestamp)}</td>
                <td>
                    <span class="device-chip" title="Device Type">${dv.deviceType || '?'}</span>
                    <span class="device-chip" title="Operating System">${dv.os || '?'}</span>
                </td>
                <td><span class="device-chip">${dv.browser || '?'}</span></td>
                <td style="font-size:12px;color:var(--text-muted)">${dv.screenResolution || '-'}<br>${dv.fingerprint || '-'}</td>
                <td><button class="btn btn-outline btn-sm" onclick="sendAlertEmail('${a.id}')">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                    Email
                </button></td>
            </tr>`;
        }).join('');

        const emailTags = emails.length === 0 ? '<em style="color:var(--text-muted);font-size:13px">No emails configured yet.</em>' :
            emails.map(e => {
                const h = e.toLowerCase() === 'timmarumo@gmail.com';
                return `<span class="email-tag" ${h ? 'style="background:#dcfce7;color:#166534;font-weight:600"' : ''}>📧 ${e}${h ? ' 📌 PRIMARY' : ''} <button onclick="removeAlertEmail('${e}')" title="${h ? 'Cannot remove primary email' : 'Remove'}" ${h ? 'disabled style="opacity:0.3;cursor:not-allowed"' : ''}>×</button></span>`;
            }).join('');

        return `
            <div class="stats-grid">
                <div class="stat-card info">
                    <div class="stat-label">📊 Total Login Events</div>
                    <div class="stat-value">${audits.length}</div>
                    <div class="stat-sub">All time</div>
                </div>
                <div class="stat-card success">
                    <div class="stat-label">✅ Successful Logins</div>
                    <div class="stat-value">${success}</div>
                    <div class="stat-sub">Authorized</div>
                </div>
                <div class="stat-card danger">
                    <div class="stat-label">❌ Failed Attempts</div>
                    <div class="stat-value">${failed}</div>
                    <div class="stat-sub">Wrong passwords</div>
                </div>
                <div class="stat-card warning">
                    <div class="stat-label">⏱️ Last 7 Days</div>
                    <div class="stat-value">${last7Days}</div>
                    <div class="stat-sub">events</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <h2>📧 Gmail Alert Recipients</h2>
                    <button class="btn btn-primary btn-sm" onclick="addAlertEmailModal()">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        Add Management Email
                    </button>
                </div>
                <div class="card-body">
                    <div style="margin-bottom:8px">
                        ${emailTags}
                    </div>
                    <p style="font-size:12px;color:var(--text-muted);margin-top:10px;line-height:1.6">
                        💎 <strong>timmarumo@gmail.com is ALWAYS INCLUDED as PRIMARY recipient.</strong>
                        ${State.isEmailJSAvailable() ? '<span style="color:var(--success);font-weight:600">✓ Auto-send ENABLED: Emails are sent DIRECTLY without popup or approval.</span>' : '<span style="color:var(--warning);font-weight:600">Auto-send not configured: Enable in <a onclick="switchView(\'settings\')" style="color:var(--primary);cursor:pointer">Settings → EmailJS</a> for NO-click direct delivery.</span>'}
                    </p>
                    ${emails.length > 0 ? `<div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap">
                        <button class="btn btn-success btn-sm" onclick="triggerPendingAlertNow()">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                            Send Test Alert Now
                        </button>
                        ${State.isEmailJSAvailable() ? `<button class="btn btn-info btn-sm" onclick="testEmailJSAutoSend()">
                            🎯 Test Direct Auto-Send (EmailJS)
                        </button>` : ''}
                    </div>` : ''}
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <h2>📜 Full Login Audit Trail (${audits.length})</h2>
                    <button class="btn btn-outline btn-sm" onclick="exportAuditsCSV()">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                        Export CSV
                    </button>
                </div>
                <div class="card-body" style="padding:0">
                    <div class="table-wrapper">
                        <table class="data-table">
                            <thead><tr>
                                <th>Result</th>
                                <th>User</th>
                                <th>Date & Time</th>
                                <th>Device</th>
                                <th>Browser</th>
                                <th>Details</th>
                                <th>Notify</th>
                            </tr></thead>
                            <tbody>${auditRows}</tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    },

    settings() {
        const defaultRate = State.getDefaultDailyRate();
        const emails = State.getAlertEmails();
        const employees = State.getEmployees().length;
        const timesheets = State.getTimesheets().length;
        const audits = State.getLoginAudits().length;
        const ejscfg = State.getEmailJSConfig();
        const ejsAvailable = State.isEmailJSAvailable();

        return `
            <div class="card">
                <div class="card-header"><h2>⚙️ Portal Settings</h2></div>
                <div class="card-body" style="padding:24px">
                    <div class="setting-section" style="background:linear-gradient(135deg,#ecfeff,#cffafe)">
                        <h3 style="color:#155e75">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                            EmailJS Auto-Send (Direct Gmail - NO Approval)
                            <span class="badge ${ejsAvailable ? 'badge-success' : 'badge-warning'}" style="margin-left:8px">${ejsAvailable ? '✓ AUTO-SEND ACTIVE' : 'Not Configured'}</span>
                        </h3>
                        <p style="font-size:13px;color:var(--text-muted);margin-bottom:14px;line-height:1.6">
                            💎 <strong>Free auto-send (200 emails/month FREE):</strong> Alerts go DIRECTLY to <strong>timmarumo@gmail.com</strong> — no popup, no button click, no approval. Sign up at
                            <a href="https://www.emailjs.com" target="_blank" rel="noopener" style="color:var(--primary);font-weight:600">emailjs.com</a> (free), create a Gmail Service + Template, paste the 3 IDs below.
                        </p>
                        <div class="form-row" style="max-width:780px">
                            <div class="form-group" style="margin-bottom:0">
                                <label>Public Key (Account → API Keys)</label>
                                <input type="text" id="ejspublic" class="form-input" value="${ejscfg.publicKey || ''}" placeholder="e.g. abc123def456xyz">
                            </div>
                            <div class="form-group" style="margin-bottom:0">
                                <label>Service ID (Email Services → Gmail)</label>
                                <input type="text" id="ejsservice" class="form-input" value="${ejscfg.serviceId || ''}" placeholder="e.g. service_xxxxxx">
                            </div>
                        </div>
                        <div style="max-width:780px">
                            <div class="form-group">
                                <label>Template ID (Email Templates)</label>
                                <input type="text" id="ejstemplate" class="form-input" value="${ejscfg.templateId || ''}" placeholder="e.g. template_xxxxxx">
                            </div>
                        </div>
                        <div style="font-size:12px;color:var(--text-muted);background:white;padding:12px;border-radius:var(--radius);margin-bottom:14px;line-height:1.7;border-left:4px solid var(--info)">
                            <strong style="color:#0e7490">📋 Template Setup:</strong> Subject field = <code style="background:#f1f5f9;padding:2px 6px;border-radius:4px">{{subject}}</code>. Body content = <code style="background:#f1f5f9;padding:2px 6px;border-radius:4px">{{message}}</code>. Template's "To email" = <code style="background:#f1f5f9;padding:2px 6px;border-radius:4px">{{to_email}}</code>.<br>
                            Optional variables: <code style="background:#f1f5f9;padding:2px 6px;border-radius:4px">{{user}} {{status}} {{datetime}} {{device_os}} {{device_browser}} {{fingerprint}}</code>
                        </div>
                        <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500;cursor:pointer;margin-bottom:14px">
                            <input type="checkbox" id="ejsenabled" ${ejscfg.enabled ? 'checked' : ''} style="width:16px;height:16px">
                            Enable Silent Auto-Send (stop asking for approval)
                        </label>
                        <div style="display:flex;gap:10px;flex-wrap:wrap">
                            <button class="btn btn-primary" onclick="saveEmailJSConfig()">💾 Save Settings</button>
                            <button class="btn btn-success btn-sm" onclick="testEmailJSAutoSend()" ${ejsAvailable ? '' : 'disabled style="opacity:0.5;pointer-events:none"'}>
                                📧 Send Test Auto-Email Now
                            </button>
                        </div>
                        ${ejsAvailable ? '<div style="margin-top:10px"><span class="badge badge-success">✓ Ready — All login alerts auto-sent to timmarumo@gmail.com</span></div>' : ''}
                    </div>

                    <div class="setting-section">
                        <h3>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                            Default Daily Rate (BWP)
                        </h3>
                        <p style="font-size:13px;color:var(--text-muted);margin-bottom:12px">Used when an employee has no specific daily rate set.</p>
                        <div style="display:flex;gap:10px;max-width:400px">
                            <input type="number" id="settingRate" class="form-input" step="0.01" min="0" value="${defaultRate}">
                            <button class="btn btn-primary" onclick="saveDefaultRate()">Save Rate</button>
                        </div>
                    </div>

                    <div class="setting-section">
                        <h3>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                            Change Admin Password
                        </h3>
                        <div class="form-row" style="max-width:600px">
                            <div class="form-group" style="margin-bottom:0">
                                <input type="password" id="oldPwd" class="form-input" placeholder="Current password">
                            </div>
                            <div class="form-group" style="margin-bottom:0">
                                <input type="password" id="newPwd" class="form-input" placeholder="New password (min 4 chars)">
                            </div>
                        </div>
                        <div style="margin-top:6px;max-width:600px">
                            <input type="password" id="newPwd2" class="form-input" placeholder="Confirm new password">
                        </div>
                        <button class="btn btn-primary" style="margin-top:12px" onclick="changeAdminPassword()">Update Password</button>
                    </div>

                    <div class="setting-section">
                        <h3>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                            Login Alert Email Recipients <span style="font-weight:400;font-size:12px;color:var(--text-muted)">(${emails.length} configured)</span>
                        </h3>
                        <div style="margin-bottom:10px">
                            ${emails.length === 0 ? '<em style="color:var(--text-muted);font-size:13px">Add emails in Login Alerts page.</em>' :
                            emails.map(e => {
                                const h = e.toLowerCase() === 'timmarumo@gmail.com';
                                return `<span class="email-tag" ${h ? 'style="background:#dcfce7;color:#166534;font-weight:600"' : ''}>📧 ${e}${h ? ' 📌 PRIMARY' : ''}</span>`;
                            }).join(' ')}
                        </div>
                        <button class="btn btn-primary btn-sm" onclick="switchView('alerts')">Manage Emails →</button>
                    </div>

                    <div class="setting-section" style="background:linear-gradient(135deg,#fef2f2,#fee2e2)">
                        <h3 style="color:var(--danger)">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                            Danger Zone
                        </h3>
                        <p style="font-size:13px;color:var(--text-muted);margin-bottom:12px">Data stored in this browser: ${employees} employees • ${timesheets} timesheet entries • ${audits} login events</p>
                        <div style="display:flex;gap:10px;flex-wrap:wrap">
                            <button class="btn btn-warning btn-sm" onclick="backupData()">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                                Download Full Backup
                            </button>
                            <button class="btn btn-info btn-sm" onclick="restoreData()">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
                                Restore from Backup
                            </button>
                            <button class="btn btn-danger btn-sm" onclick="if(confirm('⚠️ This will DELETE ALL DATA! Are you sure?')){resetAllData()}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                                Reset All Data
                            </button>
                        </div>
                    </div>

                    <div class="setting-section" style="background:linear-gradient(135deg,#ecfeff,#cffafe)">
                        <h3 style="color:#155e75">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
                            About This Portal
                        </h3>
                        <p style="font-size:13px;color:var(--text);margin-bottom:6px"><strong>Ultimate Security Management Portal</strong> — v2.0</p>
                        <p style="font-size:12px;color:var(--text-muted);line-height:1.7">
                            All data is stored in your web browser (localStorage). Your data never leaves this computer.<br>
                            <strong>Best practice:</strong> Use the Backup feature monthly. Do not clear browser storage without a backup.
                            Different browsers = separate databases.
                        </p>
                    </div>
                </div>
            </div>
        `;
    }
};

function switchView(view) {
    AppState.currentView = view;
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    const titles = { dashboard: 'Dashboard', employees: 'Employee Management', timesheets: 'Timesheets & Attendance', leave: 'Leave & Off Days', holidays: 'Paid Holidays', payroll: 'Payroll Management', reports: 'Reports & Analytics', alerts: 'Login Alerts & Audit Trail', settings: 'Portal Settings' };
    document.getElementById('pageTitle').textContent = titles[view] || '';
    if (view === 'alerts') State.markAuditsRead();
    renderView();
    updateAlertBadge();
}

function renderView() {
    document.getElementById('viewContainer').innerHTML = Views[AppState.currentView]();
}

function openEmployeeCalendar(empId) {
    AppState.selectedEmployeeForTimesheet = empId;
    AppState.calendarDate = new Date();
    switchView('timesheets');
}

function EditEmployee(id) {
    const emp = id ? State.getEmployees().find(e => e.id === id) : null;
    const isEdit = !!emp;
    const body = `
        <div class="form-group">
            <label>Full Name *</label>
            <input type="text" id="empName" class="form-input" value="${emp?.name || ''}" placeholder="e.g. Thabo Molefe">
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Position / Rank</label>
                <input type="text" id="empPosition" class="form-input" value="${emp?.position || ''}" placeholder="e.g. Senior Security Guard">
            </div>
            <div class="form-group">
                <label>Default Shift</label>
                <select id="empShift" class="form-select">
                    ${Object.entries(SHIFT_LABELS).filter(([k])=>k!=='off').map(([k, s]) =>
                        `<option value="${k}" ${(emp?.defaultShift || 'day') === k ? 'selected' : ''}>${s.icon} ${s.label} (${s.time})</option>`
                    ).join('')}
                </select>
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Daily Rate (BWP) *</label>
                <input type="number" id="empRate" class="form-input" value="${emp?.dailyRate || State.getDefaultDailyRate()}" step="0.01" min="0">
            </div>
            <div class="form-group">
                <label>Status</label>
                <select id="empStatus" class="form-select">
                    <option value="active" ${emp?.status === 'active' || !emp ? 'selected' : ''}>Active</option>
                    <option value="inactive" ${emp?.status === 'inactive' ? 'selected' : ''}>Inactive</option>
                    <option value="suspended" ${emp?.status === 'suspended' ? 'selected' : ''}>Suspended</option>
                </select>
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Phone Number</label>
                <input type="text" id="empPhone" class="form-input" value="${emp?.phone || ''}" placeholder="e.g. +267 71 234 567">
            </div>
            <div class="form-group">
                <label>Email</label>
                <input type="email" id="empEmail" class="form-input" value="${emp?.email || ''}" placeholder="e.g. name@company.co.bw">
            </div>
        </div>
        <div class="form-group">
            <label>Employment Start Date</label>
            <input type="date" id="empStart" class="form-input" value="${emp?.startDate ? toDateInput(emp.startDate) : toDateInput(new Date())}">
        </div>
        <div class="form-group">
            <label>Notes</label>
            <textarea id="empNotes" class="form-textarea" placeholder="Site assignments, certifications...">${emp?.notes || ''}</textarea>
        </div>
    `;
    const footer = `
        <button class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
        <button class="btn btn-primary" onclick="saveEmployee('${id || ''}')">${isEdit ? 'Save Changes' : 'Add Employee'}</button>
    `;
    Modal.open(isEdit ? `Edit Employee: ${emp.name}` : 'Add New Employee', body, footer);
}

function saveEmployee(id) {
    const name = document.getElementById('empName').value.trim();
    if (!name) { showToast('Employee name is required', 'error'); return; }
    const data = {
        name,
        position: document.getElementById('empPosition').value.trim(),
        defaultShift: document.getElementById('empShift').value || 'day',
        dailyRate: Number(document.getElementById('empRate').value) || State.getDefaultDailyRate(),
        phone: document.getElementById('empPhone').value.trim(),
        email: document.getElementById('empEmail').value.trim(),
        startDate: document.getElementById('empStart').value,
        status: document.getElementById('empStatus').value,
        notes: document.getElementById('empNotes').value.trim()
    };
    if (id) State.updateEmployee(id, data);
    else State.addEmployee(data);
    Modal.close();
    showToast(id ? 'Employee updated successfully' : 'Employee added successfully');
    renderView();
}

function ViewEmployee(id) {
    const emp = State.getEmployees().find(e => e.id === id);
    if (!emp) return;
    const now = new Date();
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const calc = State.calculateMonthlyPay(id, thisMonth);
    const leave = State.getEmployeeLeaveDays(id);
    const shift = SHIFT_LABELS[emp.defaultShift] || SHIFT_LABELS.day;

    const tsMonths = {};
    State.getTimesheets().filter(t => t.employeeId === id).forEach(t => {
        const key = new Date(t.date).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
        if (!tsMonths[key]) tsMonths[key] = { days: 0, hours: 0 };
        if (t.isWorkDay !== false) { tsMonths[key].days++; tsMonths[key].hours += Number(t.hoursWorked) || 0; }
    });

    const body = `
        <div style="display:flex;align-items:center;gap:16px;margin-bottom:20px;padding:16px;background:linear-gradient(135deg,#eff6ff,#dbeafe);border-radius:var(--radius)">
            <div style="width:64px;height:64px;border-radius:14px;background:linear-gradient(135deg,var(--primary),var(--primary-light));color:white;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:22px">${(emp.name || '?').split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase()}</div>
            <div style="flex:1">
                <div style="font-size:20px;font-weight:700">${emp.name}</div>
                <div style="color:var(--text-muted);margin-top:4px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                    ${emp.position || 'No position'}
                    ${shiftBadge(emp.defaultShift)}
                    <span class="badge badge-${emp.status === 'active' ? 'success' : 'secondary'}">${emp.status}</span>
                </div>
            </div>
        </div>
        <div class="form-row" style="margin-bottom:16px">
            <div style="font-size:13px"><div style="color:var(--text-muted)">📞 Phone</div><div style="font-weight:600;margin-top:2px">${emp.phone || '-'}</div></div>
            <div style="font-size:13px"><div style="color:var(--text-muted)">✉️ Email</div><div style="font-weight:600;margin-top:2px">${emp.email || '-'}</div></div>
        </div>
        <div class="form-row" style="margin-bottom:20px">
            <div style="font-size:13px"><div style="color:var(--text-muted)">📅 Start Date</div><div style="font-weight:600;margin-top:2px">${formatDate(emp.startDate) || '-'}</div></div>
            <div style="font-size:13px"><div style="color:var(--text-muted)">💰 Daily Rate</div><div style="font-weight:600;margin-top:2px">${formatCurrency(Number(emp.dailyRate) || State.getDefaultDailyRate())}</div></div>
        </div>
        <div class="leave-balance-grid" style="margin-bottom:20px">
            <div class="leave-balance-card">
                <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">This Month: Days Worked</div>
                <div style="font-size:22px;font-weight:700;color:var(--success)">${calc?.daysWorked || 0}</div>
                <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(100,(calc?.daysWorked||0)*4)}%;background:var(--success)"></div></div>
            </div>
            <div class="leave-balance-card">
                <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">Hours This Month</div>
                <div style="font-size:22px;font-weight:700;color:var(--info)">${calc?.workedHours || 0}h</div>
                <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(100, (calc?.workedHours||0)/2)}%;background:var(--info)"></div></div>
            </div>
            <div class="leave-balance-card">
                <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">Annual Leave (YTD)</div>
                <div style="font-size:22px;font-weight:700;color:var(--warning)">${leave.annual}d</div>
                <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(100,leave.annual*5)}%;background:var(--warning)"></div></div>
            </div>
            <div class="leave-balance-card">
                <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">Sick Leave (YTD)</div>
                <div style="font-size:22px;font-weight:700;color:#0891b2">${leave.sick}d</div>
                <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(100,leave.sick*10)}%;background:#0891b2"></div></div>
            </div>
            <div class="leave-balance-card">
                <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px">This Month's Pay</div>
                <div style="font-size:22px;font-weight:700;color:var(--primary)">${formatCurrency(calc?.totalPayable || 0)}</div>
            </div>
        </div>
        ${emp.notes ? `<div style="background:var(--bg);padding:12px;border-radius:var(--radius);font-size:13px;margin-bottom:16px"><div style="color:var(--text-muted);margin-bottom:4px">📝 Notes</div>${emp.notes}</div>` : ''}
        <div style="padding:14px;background:var(--bg);border-radius:var(--radius)">
            <div style="font-size:13px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px">Recent Attendance Summary</div>
            ${Object.keys(tsMonths).length === 0 ? '<div style="font-size:12px;color:var(--text-muted)">No timesheet data yet.</div>' :
            `<div class="table-wrapper"><table class="data-table" style="font-size:12px">
                <thead><tr>${Object.keys(tsMonths).slice(-6).map(k => `<th>${k}</th>`).join('')}</tr></thead>
                <tbody><tr>${Object.values(tsMonths).slice(-6).map(v => `<td><span class="badge badge-success">${v.days}d</span> ${v.hours}h</td>`).join('')}</tr></tbody>
            </table></div>`}
        </div>
    `;
    const footer = `
        <button class="btn btn-secondary" onclick="Modal.close()">Close</button>
        <button class="btn btn-outline" onclick="Modal.close();openEmployeeCalendar('${id}')">📅 Open Calendar</button>
        <button class="btn btn-primary" onclick="Modal.close();EditEmployee('${id}')">Edit Employee</button>
    `;
    Modal.open('Employee Details', body, footer);
}

function DeleteEmployee(id) {
    const emp = State.getEmployees().find(e => e.id === id);
    if (!emp) return;
    const body = `
        <div style="padding:10px 0">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px">
                <div style="width:44px;height:44px;border-radius:50%;background:#fee2e2;color:var(--danger);display:flex;align-items:center;justify-content:center">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                </div>
                <div>
                    <div style="font-weight:600;font-size:15px">Delete ${emp.name}?</div>
                    <div style="font-size:13px;color:var(--text-muted)">This will also remove all timesheets and leave records.</div>
                </div>
            </div>
        </div>
    `;
    const footer = `
        <button class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
        <button class="btn btn-danger" onclick="confirmDeleteEmployee('${id}')">Delete Employee</button>
    `;
    Modal.open('Confirm Deletion', body, footer);
}

function confirmDeleteEmployee(id) {
    State.deleteEmployee(id);
    Modal.close();
    showToast('Employee deleted', 'warning');
    renderView();
}

function openShiftAssignmentModal(empId) {
    if (!empId) { showToast('Please select an employee first', 'error'); return; }
    const emp = State.getEmployees().find(e => e.id === empId);
    if (!emp) return;
    const calDate = AppState.calendarDate;
    const year = calDate.getFullYear(), month = calDate.getMonth();
    const lastDay = new Date(year, month + 1, 0).getDate();
    const monthName = calDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

    let body = `<p style="font-size:13px;color:var(--text-muted);margin-bottom:12px">
        Assign individual shift overrides for <strong>${emp.name}</strong> in <strong>${monthName}</strong>. Default shift: <em>${(SHIFT_LABELS[emp.defaultShift]||SHIFT_LABELS.day).label}</em>.
        Click Save to apply — empty values fall back to the default shift.
    </p>
    <div style="max-height:60vh;overflow-y:auto;padding-right:4px">`;

    const weekDays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    for (let d = 1; d <= lastDay; d++) {
        const dt = new Date(year, month, d);
        const dow = dt.getDay();
        const current = State.getShiftForDate(empId, dt);
        const isWorked = State.getTimesheets().find(t => t.employeeId === empId && isSameDay(t.date, dt));
        const isLeave = State.isOnLeave(empId, dt);
        const isHoliday = State.isHoliday(dt);
        body += `<div style="display:grid;grid-template-columns:90px 1fr auto;gap:10px;align-items:center;padding:7px 8px;border-bottom:1px solid var(--border)">
            <div>
                <div style="font-weight:700;font-size:13px">${weekDays[dow]} ${d}</div>
                <div style="font-size:10px;color:var(--text-light)">
                    ${isLeave ? '🏖️ Leave' : isHoliday ? '🎄 Holiday' : isWorked ? '✅ Worked' : ''}
                </div>
            </div>
            <select class="form-select shift-select" data-day="${d}" style="padding:6px 10px;font-size:13px">
                <option value="">[Default] ${(SHIFT_LABELS[emp.defaultShift]||SHIFT_LABELS.day).icon} ${(SHIFT_LABELS[emp.defaultShift]||SHIFT_LABELS.day).label}</option>
                ${Object.entries(SHIFT_LABELS).map(([k, s]) =>
                    `<option value="${k}" ${current === k ? 'selected' : ''}>${s.icon} ${s.label}</option>`
                ).join('')}
            </select>
            <div style="font-size:10px;color:var(--text-muted);width:60px;text-align:right">${(SHIFT_LABELS[current]||{}).time || ''}</div>
        </div>`;
    }
    body += `</div>`;
    const footer = `
        <button class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
        <button class="btn btn-primary" onclick="saveShiftAssignments('${empId}',${year},${month},${lastDay})">Save All Shifts</button>
    `;
    Modal.open(`Assign Shifts — ${emp.name}`, body, footer);
}

function saveShiftAssignments(empId, year, month, lastDay) {
    document.querySelectorAll('.shift-select').forEach(sel => {
        const d = Number(sel.dataset.day);
        const dateStr = toDateInput(new Date(year, month, d));
        const val = sel.value;
        const ts = State.getTimesheets().find(t => t.employeeId === empId && isSameDay(t.date, dateStr));
        if (ts) {
            if (val === 'off') { ts.isWorkDay = false; ts.shift = null; State.saveTimesheets(State.getTimesheets()); }
            else if (val) { ts.shift = val; State.saveTimesheets(State.getTimesheets()); }
            else if (ts.shift) { delete ts.shift; State.saveTimesheets(State.getTimesheets()); }
        } else if (val) {
            State.addTimesheet({
                employeeId: empId, date: dateStr, shift: val,
                isWorkDay: val === 'off' ? false : undefined,
                hoursWorked: val === 'off' ? 0 : 12,
                notes: val === 'off' ? 'Rest day (shift assignment)' : ''
            });
        }
    });
    Modal.close();
    showToast('Shift assignments saved');
    renderView();
}

function openTimesheetDayModal(empId, year, month, day) {
    const date = new Date(year, month, day);
    const dateStr = toDateInput(date);
    const existing = State.getTimesheets().find(t => t.employeeId === empId && isSameDay(t.date, date));
    const emp = State.getEmployees().find(e => e.id === empId);
    const defaultShift = emp?.defaultShift || 'day';
    const isLeave = State.isOnLeave(empId, date);
    const leaveType = State.getLeaveTypeOnDate(empId, date);
    const isHoliday = State.isHoliday(date);
    const currentShift = (existing && existing.shift) || defaultShift;

    const body = `
        <div style="margin-bottom:16px;display:flex;gap:12px;align-items:center;padding:12px;background:var(--bg);border-radius:var(--radius)">
            <div style="width:40px;height:40px;border-radius:10px;background:linear-gradient(135deg,var(--primary),var(--primary-light));color:white;display:flex;align-items:center;justify-content:center;font-weight:700">${(emp?.name || '?').split(' ').map(x=>x[0]).join('').slice(0,2)}</div>
            <div style="flex:1">
                <div style="font-weight:700">${emp?.name}</div>
                <div style="font-size:12px;color:var(--text-muted);display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:2px">
                    📅 ${formatDate(date)}
                    ${isHoliday ? '<span class="badge badge-primary">Holiday</span>' : ''}
                    ${isLeave ? `<span class="badge badge-warning">${leaveType} Leave</span>` : ''}
                    ${isWeekend(date) ? '<span class="badge badge-secondary">Weekend</span>' : ''}
                </div>
            </div>
        </div>
        <div class="form-group">
            <label>Shift Assignment</label>
            <select id="tsShift" class="form-select">
                ${Object.entries(SHIFT_LABELS).map(([k, s]) =>
                    `<option value="${k}" ${currentShift === k ? 'selected' : ''}>${s.icon} ${s.label} — ${s.time}</option>`
                ).join('')}
            </select>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Hours Worked</label>
                <input type="number" id="tsHours" class="form-input" value="${existing?.hoursWorked ?? (existing?.isWorkDay === false ? 0 : 12)}" step="0.5" min="0" max="24">
            </div>
            <div class="form-group">
                <label>Attendance Status</label>
                <select id="tsWorked" class="form-select">
                    <option value="1" ${existing?.isWorkDay === false ? '' : 'selected'}>✅ Mark as Worked (Payable)</option>
                    <option value="0" ${existing?.isWorkDay === false ? 'selected' : ''}>🛌 Rest / Off Day (Not Payable)</option>
                </select>
            </div>
        </div>
        <div class="form-group">
            <label>Shift Notes / Site Location</label>
            <input type="text" id="tsNotes" class="form-input" value="${existing?.notes || ''}" placeholder="e.g. Night shift — Mall site B, Gate 3">
        </div>
    `;
    const footer = `
        ${existing ? `<button class="btn btn-danger" style="margin-right:auto" onclick="removeTimesheetDay('${empId}','${dateStr}')">Remove Entry</button>` : ''}
        <button class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
        <button class="btn btn-success" onclick="saveTimesheetDay('${empId}','${dateStr}')">${existing ? 'Update Entry' : 'Save Entry'}</button>
    `;
    Modal.open('Record Attendance & Shift', body, footer);
}

function saveTimesheetDay(empId, dateStr) {
    const shift = document.getElementById('tsShift').value;
    const isWorkDay = document.getElementById('tsWorked').value === '1';
    const hours = Number(document.getElementById('tsHours').value) || 0;
    const notes = document.getElementById('tsNotes').value.trim();
    State.addTimesheet({
        employeeId: empId, date: dateStr,
        isWorkDay, hoursWorked: isWorkDay ? hours : 0,
        shift, notes
    });
    Modal.close();
    showToast('Attendance & shift recorded');
    renderView();
}

function removeTimesheetDay(empId, dateStr) {
    State.removeTimesheet(empId, dateStr);
    Modal.close();
    showToast('Timesheet entry removed', 'warning');
    renderView();
}

function bulkMarkMonth() {
    const empId = AppState.selectedEmployeeForTimesheet;
    if (!empId) { showToast('Please select an employee first', 'error'); return; }
    const emp = State.getEmployees().find(e => e.id === empId);
    const cd = AppState.calendarDate;
    const year = cd.getFullYear(), month = cd.getMonth();
    const lastDay = new Date(year, month + 1, 0).getDate();
    const body = `
        <p style="margin-bottom:16px;color:var(--text-muted)">
            Mark days as worked for <strong>${emp?.name || 'employee'}</strong> in ${cd.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}.
            Leave days & holidays are automatically skipped.
        </p>
        <div class="form-row">
            <div class="form-group">
                <label>Shift</label>
                <select id="bulkShift" class="form-select">
                    <option value="">[Use Default] ${(SHIFT_LABELS[emp?.defaultShift] || SHIFT_LABELS.day).icon} ${(SHIFT_LABELS[emp?.defaultShift] || SHIFT_LABELS.day).label}</option>
                    ${Object.entries(SHIFT_LABELS).filter(([k])=>k!=='off').map(([k,s]) => `<option value="${k}">${s.icon} ${s.label}</option>`).join('')}
                </select>
            </div>
            <div class="form-group">
                <label>Hours per day</label>
                <input type="number" id="bulkHours" class="form-input" value="12" step="0.5" min="0.5" max="24">
            </div>
        </div>
        <div class="form-group">
            <label style="display:flex;align-items:center;gap:8px;font-weight:500"><input type="checkbox" id="includeWeekends" style="width:16px;height:16px"> Include weekends (Sat/Sun)</label>
        </div>
        <div class="form-group">
            <label>Site / Notes</label>
            <input type="text" id="bulkNotes" class="form-input" placeholder="e.g. Main gate, Mall site, Night patrol">
        </div>
    `;
    const footer = `
        <button class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
        <button class="btn btn-success" onclick="doBulkMarkMonth('${empId}',${year},${month},${lastDay})">Mark Days</button>
    `;
    Modal.open('Bulk Mark Worked Days', body, footer);
}

function doBulkMarkMonth(empId, year, month, lastDay) {
    const hours = Number(document.getElementById('bulkHours').value) || 8;
    const notes = document.getElementById('bulkNotes').value.trim();
    const includeWeekends = document.getElementById('includeWeekends').checked;
    const shift = document.getElementById('bulkShift').value || undefined;
    let count = 0;
    for (let d = 1; d <= lastDay; d++) {
        const dt = new Date(year, month, d);
        if (!includeWeekends && isWeekend(dt)) continue;
        if (State.isOnLeave(empId, dt)) continue;
        if (State.isHoliday(dt)) continue;
        State.addTimesheet({ employeeId: empId, date: toDateInput(dt), isWorkDay: true, hoursWorked: hours, notes, shift });
        count++;
    }
    Modal.close();
    showToast(`Marked ${count} days as worked`, 'success');
    renderView();
}

function addLeaveModal() {
    const employees = State.getEmployees().filter(e => e.status === 'active');
    if (employees.length === 0) { showToast('Please add employees first', 'error'); return; }
    const body = `
        <div class="form-group">
            <label>Employee *</label>
            <select id="leaveEmp" class="form-select">
                ${employees.map(e => {
                    const s = SHIFT_LABELS[e.defaultShift] || SHIFT_LABELS.day;
                    return `<option value="${e.id}">${e.name} (${s.icon} ${s.label.split(' ')[0]})</option>`;
                }).join('')}
            </select>
        </div>
        <div class="form-group">
            <label>Leave Type</label>
            <select id="leaveType" class="form-select">
                <option value="annual">🌴 Annual Leave (Paid)</option>
                <option value="sick">🤒 Sick Leave (Paid)</option>
                <option value="paid">✅ Other Paid Leave</option>
                <option value="unpaid">💤 Unpaid Leave / Off Day</option>
            </select>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>From Date *</label>
                <input type="date" id="leaveStart" class="form-input" value="${toDateInput(new Date())}">
            </div>
            <div class="form-group">
                <label>To Date *</label>
                <input type="date" id="leaveEnd" class="form-input" value="${toDateInput(new Date())}">
            </div>
        </div>
        <div class="form-group">
            <label>Reason / Notes</label>
            <textarea id="leaveReason" class="form-textarea" placeholder="Reason for leave, contact details, handover info..."></textarea>
        </div>
    `;
    const footer = `
        <button class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
        <button class="btn btn-primary" onclick="saveLeave()">Save Leave Record</button>
    `;
    Modal.open('Record Leave / Off Day', body, footer);
}

function saveLeave() {
    const employeeId = document.getElementById('leaveEmp').value;
    const type = document.getElementById('leaveType').value;
    const startDate = document.getElementById('leaveStart').value;
    const endDate = document.getElementById('leaveEnd').value;
    if (!startDate || !endDate) { showToast('Please select dates', 'error'); return; }
    if (new Date(endDate) < new Date(startDate)) { showToast('End date must be after start date', 'error'); return; }
    State.addLeaveRecord({
        employeeId, type, startDate, endDate,
        reason: document.getElementById('leaveReason').value.trim()
    });
    Modal.close();
    showToast('Leave record added');
    renderView();
}

function deleteLeaveRecord(id) {
    State.deleteLeaveRecord(id);
    showToast('Leave record deleted', 'warning');
    renderView();
}

function addHolidayModal() {
    const year = new Date().getFullYear();
    const body = `
        <div class="form-group">
            <label>Holiday Name *</label>
            <input type="text" id="holName" class="form-input" placeholder="e.g. Botswana Day">
        </div>
        <div class="form-row">
            <div class="form-group">
                <label>Date *</label>
                <input type="date" id="holDate" class="form-input" value="${year}-01-01">
            </div>
            <div class="form-group">
                <label>Type</label>
                <select id="holType" class="form-select">
                    <option value="paid">💰 Paid Holiday (counts in payroll)</option>
                    <option value="unpaid">📅 Observance (Unpaid)</option>
                </select>
            </div>
        </div>
        <p style="font-size:12px;color:var(--text-muted);margin-top:10px;line-height:1.6">
            💡 Paid holidays are automatically added as payable days for all active employees.
        </p>
    `;
    const footer = `
        <button class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
        <button class="btn btn-primary" onclick="saveHoliday()">Add Holiday</button>
    `;
    Modal.open('Add Company Holiday', body, footer);
}

function saveHoliday() {
    const name = document.getElementById('holName').value.trim();
    const date = document.getElementById('holDate').value;
    if (!name) { showToast('Holiday name is required', 'error'); return; }
    if (!date) { showToast('Please select a date', 'error'); return; }
    State.addHoliday({ name, date, type: document.getElementById('holType').value });
    Modal.close();
    showToast('Holiday added');
    renderView();
}

function deleteHoliday(id) {
    State.deleteHoliday(id);
    showToast('Holiday deleted', 'warning');
    renderView();
}

function changePayrollMonth(val) {
    const [y, m] = val.split('-').map(Number);
    AppState.filterMonth = new Date(y, m - 1, 1);
    renderView();
}
function changePayrollYear(val) {
    AppState.filterMonth = new Date(Number(val), AppState.filterMonth.getMonth(), 1);
    renderView();
}

function finalizePayroll(year, month) {
    const y = Number(year), m = Number(month);
    const monthDate = new Date(y, m, 1);
    const employees = State.getEmployees();
    const details = [];
    let total = 0;
    employees.forEach(e => {
        const c = State.calculateMonthlyPay(e.id, monthDate);
        if (c) {
            details.push({
                employeeId: e.id, employeeName: e.name, dailyRate: c.dailyRate,
                daysWorked: c.daysWorked, leaveDays: c.leaveDaysThisMonth,
                holidays: c.paidHolidays, totalPayableDays: c.totalPayableDays,
                totalPayable: c.totalPayable
            });
            total += c.totalPayable;
        }
    });
    State.addPayrollRun({
        year: y, month: m,
        monthName: monthDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
        employeeCount: employees.length,
        totalAmount: total, details
    });
    showToast('Payroll finalized and saved to history', 'success');
    renderView();
}

function exportPayrollCSV(periodStr) {
    const [y, m] = periodStr.split('-').map(Number);
    const monthDate = new Date(y, m - 1, 1);
    const employees = State.getEmployees();
    const headers = ['Employee', 'Position', 'Default Shift', 'Daily Rate', 'Days Worked', 'Paid Leave Days', 'Unpaid Leave Days', 'Paid Holidays', 'Total Payable Days', 'Gross Pay (BWP)'];
    const rows = employees.map(e => {
        const c = State.calculateMonthlyPay(e.id, monthDate);
        return [e.name, e.position || '', (SHIFT_LABELS[e.defaultShift] || SHIFT_LABELS.day).label, c?.dailyRate || 0, c?.daysWorked || 0, c?.leaveDaysThisMonth || 0, c?.unpaidLeaveThisMonth || 0, c?.paidHolidays || 0, c?.totalPayableDays || 0, c?.totalPayable || 0];
    });
    const totalRow = ['TOTAL', '', '', '', rows.reduce((s,r)=>s+Number(r[4]),0), rows.reduce((s,r)=>s+Number(r[5]),0), rows.reduce((s,r)=>s+Number(r[6]),0), rows.reduce((s,r)=>s+Number(r[7]),0), rows.reduce((s,r)=>s+Number(r[8]),0), rows.reduce((s,r)=>s+Number(r[9]),0)];
    rows.push(totalRow);
    exportCSV(`payroll_${periodStr}.csv`, headers, rows);
    showToast('CSV exported');
}

function exportEmployeesCSV() {
    const employees = State.getEmployees();
    const headers = ['Name', 'Position', 'Default Shift', 'Daily Rate (BWP)', 'Phone', 'Email', 'Start Date', 'Status', 'Notes'];
    const rows = employees.map(e => [e.name, e.position || '', (SHIFT_LABELS[e.defaultShift] || SHIFT_LABELS.day).label, e.dailyRate || State.getDefaultDailyRate(), e.phone || '', e.email || '', formatDate(e.startDate), e.status, e.notes || '']);
    exportCSV('employees.csv', headers, rows);
    showToast('Employees exported');
}

function exportAuditsCSV() {
    const audits = State.getLoginAudits();
    const headers = ['Timestamp', 'Result', 'User', 'Device Type', 'OS', 'Browser', 'Screen', 'Fingerprint', 'Language', 'Cookies'];
    const rows = audits.map(a => {
        const d = a.device || {};
        return [formatDateTime(a.timestamp), a.success ? 'Success' : 'FAILED', a.username || 'Management', d.deviceType || '', d.os || '', d.browser || '', d.screenResolution || '', d.fingerprint || '', d.language || '', d.cookiesEnabled || ''];
    }).reverse();
    exportCSV(`login_audits_${toDateInput(new Date())}.csv`, headers, rows);
    showToast('Audit log exported');
}

function addAlertEmailModal() {
    const emails = State.getAlertEmails();
    const tags = emails.length === 0 ? '<em style="color:var(--text-muted);font-size:13px">No emails added yet.</em>' :
        emails.map(e => `<span class="email-tag">📧 ${e} <button onclick="removeAlertEmail('${e}')" title="Remove">×</button></span>`).join('');
    const body = `
        <p style="font-size:13px;color:var(--text-muted);margin-bottom:12px;line-height:1.6">
            Add Gmail addresses for managers who should receive login alerts. On every login, a pre-filled Gmail email will open automatically with all device details.
        </p>
        <div style="margin-bottom:12px">${tags}</div>
        <div style="display:flex;gap:8px">
            <input type="email" id="newAlertEmail" class="form-input" placeholder="e.g. director@company.co.bw" style="flex:1">
            <button class="btn btn-primary" onclick="doAddAlertEmail()">Add Email</button>
        </div>
        <p style="font-size:11px;color:var(--text-light);margin-top:10px">
            🔐 Tip: You can add multiple emails — they'll all be in the To: field.
        </p>
    `;
    const footer = `<button class="btn btn-secondary" onclick="Modal.close()">Close</button>`;
    Modal.open('📧 Configure Alert Emails', body, footer);
}

function doAddAlertEmail() {
    const input = document.getElementById('newAlertEmail');
    const email = input.value.trim();
    try {
        State.addAlertEmail(email);
        input.value = '';
        showToast('Email added to alert list');
        addAlertEmailModal();
        renderView();
    } catch (e) {
        showToast(e.message, 'error');
    }
}

function removeAlertEmail(email) {
    State.removeAlertEmail(email);
    showToast('Email removed', 'warning');
    if (AppState.currentView === 'alerts') renderView();
    else addAlertEmailModal();
}

function sendAlertEmail(auditId) {
    const a = State.getLoginAudits().find(x => x.id === auditId);
    if (!a) return;
    const dv = a.device || {};
    const d = new Date(a.timestamp);
    const emails = State.getAlertEmails();
    if (emails.length === 0) { showToast('Add alert emails in Settings first', 'error'); switchView('settings'); return; }
    const subject = encodeURIComponent(`[ALERT] ${a.success ? 'Successful' : 'FAILED'} Login - ${dv.os} ${dv.browser} - ${d.toLocaleDateString('en-GB')}`);
    const body = encodeURIComponent(
`Ultimate Security — Login Alert
====================================

${a.success ? '✅ AUTHORIZED LOGIN SUCCESSFUL' : '⚠️ FAILED LOGIN ATTEMPT (wrong password)'}

User: ${a.username || 'Management'}
Time: ${d.toLocaleString('en-GB')}
Device Type: ${dv.deviceType || 'Unknown'}
Operating System: ${dv.os || 'Unknown'}
Browser: ${dv.browser || 'Unknown'}
Screen Resolution: ${dv.screenResolution || 'Unknown'}
Language: ${dv.language || 'Unknown'}
Cookies: ${dv.cookiesEnabled || 'Unknown'}
Browser Fingerprint: ${dv.fingerprint || 'Unknown'}
Platform: ${dv.platform || 'Unknown'}
User Agent String: ${dv.userAgent || 'Unknown'}

If this was NOT an authorized login by management:
→ Immediately change the admin password in Settings
→ Check the audit log for similar attempts

---
Sent by Ultimate Security Management Portal
`);
    const url = `mailto:${emails.join(',')}?subject=${subject}&body=${body}`;
    window.location.href = url;
}

function triggerPendingAlertNow() {
    const audits = State.getLoginAudits();
    if (audits.length === 0) {
        const fake = { id: uid(), success: true, username: 'Management', device: getDeviceInfo(), timestamp: Date.now() };
        sendAlertEmailDirect(fake);
    } else {
        sendAlertEmail(audits[audits.length - 1].id);
    }
}

function sendAlertEmailDirect(a) {
    const dv = a.device || {};
    const d = new Date(a.timestamp);
    const emails = State.getAlertEmails();
    if (emails.length === 0) { showToast('Add alert emails first', 'error'); return; }
    const subject = encodeURIComponent(`[TEST ALERT] ${a.success ? 'Successful' : 'FAILED'} Login`);
    const body = encodeURIComponent(
`TEST ALERT — Ultimate Security
====================================

${a.success ? '✅ Login Successful' : '⚠️ Failed Login'}

User: ${a.username || 'Management'}
Time: ${d.toLocaleString('en-GB')}
Device Type: ${dv.deviceType || 'Unknown'}
OS: ${dv.os || 'Unknown'}
Browser: ${dv.browser || 'Unknown'}
Screen: ${dv.screenResolution || 'Unknown'}
Fingerprint: ${dv.fingerprint || 'Unknown'}

--- This is a TEST alert ---
`);
    window.location.href = `mailto:${emails.join(',')}?subject=${subject}&body=${body}`;
}

function saveDefaultRate() {
    const v = Number(document.getElementById('settingRate').value);
    State.setDefaultDailyRate(v);
    showToast(`Default daily rate saved: ${formatCurrency(v)}`);
}

function changeAdminPassword() {
    const oldP = document.getElementById('oldPwd').value;
    const newP = document.getElementById('newPwd').value;
    const newP2 = document.getElementById('newPwd2').value;
    if (!newP || newP.length < 4) { showToast('New password must be at least 4 characters', 'error'); return; }
    if (newP !== newP2) { showToast('New passwords do not match', 'error'); return; }
    if (State.changePassword(oldP, newP)) {
        showToast('Admin password updated successfully');
        document.getElementById('oldPwd').value = '';
        document.getElementById('newPwd').value = '';
        document.getElementById('newPwd2').value = '';
    } else {
        showToast('Current password is incorrect', 'error');
    }
}

function resetAllData() {
    ['admin_pass','default_daily_rate','employees','timesheets','leave_records','holidays','payroll_runs','login_audits','alert_emails'].forEach(k => DB.remove(k));
    State.logout();
    setTimeout(() => location.reload(), 500);
}

function backupData() {
    const data = {
        version: 2,
        exportedAt: new Date().toISOString(),
        admin_pass: DB.get('admin_pass', null),
        default_daily_rate: DB.get('default_daily_rate', 150),
        employees: DB.get('employees', []),
        timesheets: DB.get('timesheets', []),
        leave_records: DB.get('leave_records', []),
        holidays: DB.get('holidays', []),
        payroll_runs: DB.get('payroll_runs', []),
        login_audits: DB.get('login_audits', []),
        alert_emails: DB.get('alert_emails', [])
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ultimate_security_backup_v2_${toDateInput(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup file downloaded');
}

function restoreData() {
    Modal.open('Restore Data from Backup', `
        <div style="padding:10px 0">
            <p style="color:var(--danger);margin-bottom:16px">⚠️ This will replace ALL current data with the backup file. Cannot be undone.</p>
            <div class="form-group">
                <label>Select backup (.json) file</label>
                <input type="file" id="restoreInput" accept=".json" class="form-input">
            </div>
        </div>
    `, `
        <button class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
        <button class="btn btn-danger" onclick="doRestore()">Overwrite & Restore</button>
    `, () => {
        document.getElementById('restoreInput').addEventListener('change', function(e) {
            window._restoreFile = e.target.files[0];
        });
    });
}

function doRestore() {
    const file = window._restoreFile;
    if (!file) { showToast('Please select a backup file', 'error'); return; }
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            if (data.admin_pass) DB.set('admin_pass', data.admin_pass);
            if (data.default_daily_rate !== undefined) DB.set('default_daily_rate', data.default_daily_rate);
            if (data.employees) DB.set('employees', data.employees);
            if (data.timesheets) DB.set('timesheets', data.timesheets);
            if (data.leave_records) DB.set('leave_records', data.leave_records);
            if (data.holidays) DB.set('holidays', data.holidays);
            if (data.payroll_runs) DB.set('payroll_runs', data.payroll_runs);
            if (data.login_audits) DB.set('login_audits', data.login_audits);
            if (data.alert_emails) DB.set('alert_emails', data.alert_emails);
            Modal.close();
            showToast('Data restored successfully. Please login again.');
            setTimeout(() => { State.logout(); location.reload(); }, 1500);
        } catch (err) {
            showToast('Invalid backup file', 'error');
        }
    };
    reader.readAsText(file);
}

function initLogin() {
    const hasSetup = State.hasSetup();
    document.getElementById('loginForm').classList.toggle('hidden', hasSetup === false);
    document.getElementById('setupForm').classList.toggle('hidden', hasSetup === true);

    document.getElementById('loginBtn').onclick = function() {
        const pwd = document.getElementById('password').value;
        if (State.login(pwd, true)) {
            document.getElementById('loginError').classList.add('hidden');
            enterApp();
            setTimeout(checkPendingAlert, 800);
        } else {
            document.getElementById('loginError').classList.remove('hidden');
        }
    };

    document.getElementById('password').addEventListener('keypress', e => {
        if (e.key === 'Enter') document.getElementById('loginBtn').click();
    });

    document.getElementById('setupBtn').onclick = function() {
        const p1 = document.getElementById('newPassword').value;
        const p2 = document.getElementById('confirmPassword').value;
        if (!p1 || p1.length < 4) { showToast('Password must be at least 4 characters', 'error'); return; }
        if (p1 !== p2) { showToast('Passwords do not match', 'error'); return; }
        State.setup(p1);
        State.recordLoginAudit(true);
        showToast('Admin password created successfully');
        enterApp();
    };
}

function checkPendingAlert() {
    try {
        if (State.isEmailJSAvailable()) {
            localStorage.removeItem('sg_pending_alert_url');
            return;
        }
        const url = localStorage.getItem('sg_pending_alert_url');
        if (url) {
            localStorage.removeItem('sg_pending_alert_url');
            setTimeout(() => {
                Modal.open('🔔 Login Alert Ready to Send', `
                    <div style="padding:6px 0">
                        <p style="margin-bottom:12px">A new login just occurred. Gmail is ready to send alerts to:</p>
                        <p style="margin-bottom:16px">${(State.getAlertEmails()||[]).map(e=>{const h=e.toLowerCase()==='timmarumo@gmail.com';return `<span class="email-tag" ${h?'style="background:#dcfce7;color:#166534"':''}>📧 ${e}${h?' 📌':''}</span>`}).join(' ') || '<em>Configure emails in Settings →</em>'}</p>
                        <p style="font-size:13px;color:var(--text-muted)">Click below to open Gmail with the alert email pre-filled (all device details included). You just need to press <strong>Send</strong> in Gmail. <em><a onclick="switchView('settings');Modal.close()" style="color:var(--primary);cursor:pointer">Enable silent auto-send →</a></em></p>
                    </div>
                `, `
                    <button class="btn btn-secondary" onclick="Modal.close()">Later</button>
                    <button class="btn btn-success" onclick="window.location.href='${url.replace(/'/g,"\\'")}';Modal.close()">📧 Open Gmail Alert</button>
                `);
            }, 300);
        }
    } catch (e) {}
}

function saveEmailJSConfig() {
    try {
        const cfg = {
            publicKey: (document.getElementById('ejspublic')?.value || '').trim(),
            serviceId: (document.getElementById('ejsservice')?.value || '').trim(),
            templateId: (document.getElementById('ejstemplate')?.value || '').trim(),
            enabled: !!document.getElementById('ejsenabled')?.checked
        };
        if (cfg.enabled && (!cfg.publicKey || !cfg.serviceId || !cfg.templateId)) {
            showToast('Please fill all 3 IDs before enabling auto-send', 'error');
            return;
        }
        State.saveEmailJSConfig(cfg);
        showToast('EmailJS settings saved! Send a test email to confirm.', 'success');
        setTimeout(() => switchView('settings'), 50);
    } catch (e) { showToast(e.message || 'Save failed', 'error'); }
}

function testEmailJSAutoSend() {
    try {
        const cfg = State.getEmailJSConfig();
        if (!cfg.enabled || !cfg.publicKey || !cfg.serviceId || !cfg.templateId) {
            showToast('Configure & enable EmailJS first', 'warning');
            return;
        }
        if (typeof emailjs === 'undefined') { showToast('EmailJS SDK not loaded - check internet', 'error'); return; }
        if (!emailjs._config?.publicKey) { try { emailjs.init({ publicKey: cfg.publicKey }); } catch (e) {} }

        const now = new Date();
        const dev = getDeviceInfo();
        const emails = (State.getAlertEmails()||[]).filter(Boolean);
        const msg = `TEST ALERT — Ultimate Security

✅ This test confirms silent auto-send is working correctly!
You will receive all future login alerts this way.
NO popups, NO clicks, NO approvals needed.

Test User: Management (TEST)
Time: ${now.toLocaleString('en-GB')}
Device: ${dev.deviceType}
OS: ${dev.os}
Browser: ${dev.browser}
Screen: ${dev.screenResolution}
Fingerprint: ${dev.fingerprint}

If you received this email in timmarumo@gmail.com, auto-send is set up correctly! 🎉
`;
        const params = {
            to_email: emails.join(','),
            to_name: 'Ultimate Security Management',
            from_name: 'Ultimate Security Portal',
            subject: '[TEST] Ultimate Security Auto-Email Working ✅',
            message: msg,
            user: 'Management (TEST)',
            status: 'TEST',
            datetime: now.toLocaleString('en-GB'),
            device_type: dev.deviceType,
            device_os: dev.os,
            device_browser: dev.browser,
            device_screen: dev.screenResolution,
            fingerprint: dev.fingerprint,
            reply_to: 'no-reply@ultimatesecurity.local'
        };

        showToast('Sending test email...', 'info');
        emailjs.send(cfg.serviceId, cfg.templateId, params).then(
            () => {
                showToast(`🎉 Test email auto-sent to ${emails.length} recipient(s)! Check timmarumo@gmail.com`, 'success');
            },
            (err) => {
                console.error(err);
                showToast('Send FAILED: ' + (err?.text || err?.message || 'check EmailJS service/template IDs'), 'error');
            }
        );
    } catch (e) { showToast(e.message || 'Test failed', 'error'); }
}

function enterApp() {
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    const now = new Date();
    document.getElementById('currentDate').textContent = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    updateAlertBadge();
    switchView('dashboard');
}

document.addEventListener('DOMContentLoaded', function() {
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.getElementById('modalClose').onclick = () => Modal.close();
    const backdrop = document.querySelector('.modal-backdrop');
    if (backdrop) backdrop.addEventListener('click', () => Modal.close());

    document.getElementById('logoutBtn').onclick = function() {
        if (confirm('Are you sure you want to logout?')) {
            State.logout();
            location.reload();
        }
    };

    document.getElementById('backupBtn').onclick = backupData;
    document.getElementById('restoreBtn').onclick = restoreData;

    if (State.auth()) {
        enterApp();
    } else {
        initLogin();
    }
});
