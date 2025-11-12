//  ------------------------------------------------------------------------------------
//                             Logic for TaskFlow 
//  ------------------------------------------------------------------------------------

(function () {
    const DB_KEY = 'taskflow.tasks.v1';

    // element refs (safe to query now because this script runs after DOM)
    const listEl = document.getElementById('list');
    const emptyEl = document.getElementById('empty');
    const addBtn = document.getElementById('addBtn');
    const qInput = document.getElementById('q');
    const filter = document.getElementById('filter');
    const sort = document.getElementById('sort');
    const statsEl = document.getElementById('stats');
    const reminderWindow = document.getElementById('reminderWindow');
    const notifyToggle = document.getElementById('notifyToggle');

    const modal = document.getElementById('taskModal');
    const modalTitle = document.getElementById('modalTitle');
    const taskTitle = document.getElementById('taskTitle');
    const taskDesc = document.getElementById('taskDesc');
    const taskDue = document.getElementById('taskDue');
    const taskPriority = document.getElementById('taskPriority');
    const saveBtn = document.getElementById('saveTask');
    const cancelBtn = document.getElementById('cancelModal');

    // ----------------------------------------------------------------------------
    //                                state
    // ----------------------------------------------------------------------------
    let tasks = JSON.parse(localStorage.getItem(DB_KEY) || '[]');
    let editId = null;
    let notifyPermission = false;

    // -----------------------------------------------------------------------------------                                     helpers
    // -----------------------------------------------------------------------------------
    const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const save = () => localStorage.setItem(DB_KEY, JSON.stringify(tasks));
    const humanDate = (iso) => iso ? new Date(iso).toLocaleString() : 'No due date';

    // ----------------------------------------------------------------------------
    //                               modal control
    // ----------------------------------------------------------------------------
    function openModal(id = null) {
        editId = id;
        if (id) {
            const t = tasks.find(x => x.id === id);
            modalTitle.textContent = 'Edit Task';
            taskTitle.value = t.title || '';
            taskDesc.value = t.desc || '';
            taskDue.value = t.due ? new Date(t.due).toISOString().slice(0, 16) : '';
            taskPriority.value = t.priority || 'medium';
        } else {
            modalTitle.textContent = 'Add Task';
            taskTitle.value = '';
            taskDesc.value = '';
            taskDue.value = '';
            taskPriority.value = 'medium';
        }
        modal.classList.add('show');
        modal.setAttribute('aria-hidden', 'false');
        taskTitle.focus();
    }
    function closeModal() {
        editId = null;
        modal.classList.remove('show');
        modal.setAttribute('aria-hidden', 'true');
        // reset fields
        taskTitle.value = ''; taskDesc.value = ''; taskDue.value = ''; taskPriority.value = 'medium';
    }

    // create/update
    function handleSave() {
        const title = taskTitle.value.trim();
        if (!title) { alert('Title is required'); taskTitle.focus(); return; }
        const desc = taskDesc.value.trim();
        const due = taskDue.value ? new Date(taskDue.value).toISOString() : null;
        const priority = taskPriority.value || 'medium';

        if (editId) {
            const t = tasks.find(x => x.id === editId);
            if (!t) { alert('Task not found'); closeModal(); return; }
            t.title = title; t.desc = desc; t.due = due; t.priority = priority; t.updated = Date.now();
            showToast('Task updated');
        } else {
            tasks.push({ id: uid(), title, desc, due, priority, completed: false, created: Date.now(), updated: Date.now() });
            showToast('Task added');
        }
        save(); closeModal(); render();
    }

    // actions
    function toggleComplete(id) {
        tasks = tasks.map(t => t.id === id ? { ...t, completed: !t.completed, updated: Date.now() } : t);
        save(); render();
    }
    function removeTask(id) {
        if (!confirm('Delete this task?')) return;
        tasks = tasks.filter(t => t.id !== id);
        save(); render();
        showToast('Task deleted');
    }

    // render
    function render() {
        const q = qInput.value.trim().toLowerCase();
        const f = filter.value;
        const s = sort.value;

        let out = tasks.slice();
        if (q) out = out.filter(t => (t.title || '').toLowerCase().includes(q) || (t.desc || '').toLowerCase().includes(q));
        const now = new Date();
        out = out.filter(t => {
            if (f === 'all') return true;
            if (f === 'active') return !t.completed && (!t.due || new Date(t.due) > now);
            if (f === 'completed') return t.completed;
            if (f === 'overdue') return !t.completed && t.due && new Date(t.due) <= now;
        });

        if (s === 'dateAsc') out.sort((a, b) => (a.due || '') > (b.due || '') ? 1 : -1);
        if (s === 'dateDesc') out.sort((a, b) => (a.due || '') < (b.due || '') ? 1 : -1);
        if (s === 'createdDesc') out.sort((a, b) => b.created - a.created);

        listEl.innerHTML = '';
        if (out.length === 0) { emptyEl.style.display = 'block'; statsEl.textContent = `${tasks.length} task${tasks.length !== 1 ? 's' : ''}`; return; }
        emptyEl.style.display = 'none';

        out.forEach(t => {
            const item = document.createElement('div'); item.className = 'task';
            const meta = document.createElement('div'); meta.className = 'meta';
            const title = document.createElement('h3'); title.textContent = t.title; if (t.completed) title.style.textDecoration = 'line-through';
            const desc = document.createElement('div'); desc.className = 'desc'; desc.textContent = t.desc || '';
            const tags = document.createElement('div'); tags.className = 'tags';
            const due = document.createElement('span'); due.className = 'pill small'; due.textContent = 'Due: ' + humanDate(t.due);
            if (t.due && new Date(t.due) <= new Date() && !t.completed) due.classList.add('danger');
            const pri = document.createElement('span'); pri.className = 'pill small'; pri.textContent = (t.priority || 'medium');
            tags.appendChild(due); tags.appendChild(pri);
            meta.appendChild(title); meta.appendChild(desc); meta.appendChild(tags);

            const actions = document.createElement('div'); actions.className = 'actions';
            const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!t.completed; cb.addEventListener('change', () => toggleComplete(t.id));
            const editBtn = document.createElement('button'); editBtn.className = 'btn ghost small'; editBtn.textContent = 'Edit'; editBtn.addEventListener('click', () => openModal(t.id));
            const delBtn = document.createElement('button'); delBtn.className = 'btn ghost small danger'; delBtn.textContent = 'Delete'; delBtn.addEventListener('click', () => removeTask(t.id));
            actions.appendChild(cb); actions.appendChild(editBtn); actions.appendChild(delBtn);

            item.appendChild(meta); item.appendChild(actions);
            listEl.appendChild(item);
        });

        statsEl.textContent = `${tasks.length} task${tasks.length !== 1 ? 's' : ''} • ${tasks.filter(t => t.completed).length} done`;
    }

    // toast
    function showToast(msg, timeout = 3500) {
        const root = document.getElementById('toastRoot');
        const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
        root.appendChild(el);
        setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.remove(), 300); }, timeout);
    }

    // reminders
    function checkReminders() {
        const windowMin = Math.max(1, parseInt(reminderWindow.value || 60));
        const now = Date.now(); const windowMs = windowMin * 60 * 1000;
        const upcoming = tasks.filter(t => !t.completed && t.due && (new Date(t.due).getTime() - now) <= windowMs && (new Date(t.due).getTime() - now) > -5 * 60 * 1000);
        for (const t of upcoming) {
            if (t._lastReminder && (now - t._lastReminder) < windowMs) continue;
            t._lastReminder = now;
            showToast(`Reminder: ${t.title} — due ${humanDate(t.due)}`);
            if (notifyPermission) { try { new Notification(t.title, { body: t.desc || ('Due: ' + humanDate(t.due)) }); } catch (e) { console.warn(e) } }
        }
        save();
    }

    // notifications toggle
    notifyToggle.addEventListener('click', async () => {
        if (!('Notification' in window)) { alert('Browser notifications are not supported in this browser.'); return; }
        const perm = await Notification.requestPermission(); notifyPermission = perm === 'granted';
        notifyToggle.textContent = notifyPermission ? 'Notifications: ON' : 'Enable notifications';
        notifyToggle.classList.toggle('btn', notifyPermission);
    });

    // event wiring
    addBtn.addEventListener('click', () => openModal());
    cancelBtn.addEventListener('click', closeModal);
    saveBtn.addEventListener('click', handleSave);
    qInput.addEventListener('input', render);
    filter.addEventListener('change', render);
    sort.addEventListener('change', render);

    // keyboard shortcut: n to add
    document.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'n' && !modal.classList.contains('show')) { openModal(); e.preventDefault(); } });

    // start
    render(); checkReminders(); setInterval(checkReminders, 30 * 1000);

    // expose debug (optional)
    window._taskflow = { tasks, render };
})();

//   ------------------------------------------------------------------------------------
//                           End of TaskFlow  logic
//   ------------------------------------------------------------------------------------