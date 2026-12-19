import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Routes, Route, NavLink, Navigate, useNavigate } from 'react-router-dom';
import {
  Building2, LayoutDashboard, Users, ContactRound,
  ClipboardList, ReceiptIndianRupee, CalendarDays,
  Bell, ShieldCheck, ClipboardCheck, Ticket,
  LogOut, Menu, X, ArrowRight, CheckCircle2,
  AlertCircle, LoaderCircle, Inbox, Search,
  RefreshCw, Eye, EyeOff, Wrench, Clock, Copy
} from 'lucide-react';
import { setUser } from './main';

const API_URL = 'http://localhost:8000/api';

async function api(path, token, method = 'GET', body) {
  const response = await fetch(API_URL + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Request failed');
  }

  return data;
}

const roles = {
  admin: 'Society Admin',
  resident: 'Resident',
  staff: 'Staff Member',
  security: 'Security Guard'
};

const menus = {
  admin: [
    ['Overview', '/admin/dashboard', LayoutDashboard],
    ['Residents', '/admin/residents', Users],
    ['Staff', '/admin/staff', ContactRound],
    ['Complaints', '/admin/complaints', ClipboardList],
    ['Invoices', '/admin/invoices', ReceiptIndianRupee],
    ['Facilities', '/facilities', Building2],
    ['Notices', '/notices', Bell]
  ],
  resident: [
    ['Complaints', '/complaints/my-tickets', ClipboardList],
    ['Invoices', '/invoices/my-invoices', ReceiptIndianRupee],
    ['Visitor passes', '/visitors/my-logs', Ticket],
    ['Facilities', '/facilities', Building2],
    ['Bookings', '/facilities/my-bookings', CalendarDays],
    ['Notices', '/notices', Bell]
  ],
  staff: [
    ['Tasks', '/staff/tasks', Wrench],
    ['Attendance', null, ClipboardCheck]
  ],
  security: [
    ['Visitors', '/security/visitors', ShieldCheck],
    ['Attendance', null, ClipboardCheck]
  ]
};

const labels = {
  _id: 'Pass ID',
  name: 'Full name',
  email: 'Email address',
  password: 'Password',
  wing: 'Wing',
  flatNumber: 'Flat number',
  approvalStatus: 'Approval status',
  assignedTo: 'Assigned staff',
  residentId: 'Resident',
  category: 'Category',
  description: 'Description',
  priority: 'Priority',
  status: 'Status',
  repairNotes: 'Repair notes',
  billingMonth: 'Billing month',
  totalAmount: 'Total amount',
  dueDate: 'Due date',
  paymentStatus: 'Payment status',
  visitorName: 'Visitor name',
  visitorPhone: 'Visitor phone',
  passCode: 'Pass code',
  purpose: 'Purpose',
  validUntil: 'Valid until',
  entryTime: 'Entry time',
  exitTime: 'Exit time',
  facilityId: 'Facility',
  hourlyRate: 'Hourly rate',
  isActive: 'Availability',
  startTime: 'Start time',
  endTime: 'End time',
  bookingStatus: 'Booking status',
  closureOtp: 'Closure OTP',
  createdAt: 'Created on'
};

const human = value =>
  String(value ?? '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());

const money = value =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR'
  }).format(Number(value));

function dateText(value) {
  if (!value) return '—';

  const date = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? value + 'T00:00:00'
      : value
  );

  return isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
}

function today() {
  const d = new Date();

  return `${d.getFullYear()}-${String(
    d.getMonth() + 1
  ).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function useRecords(path, token, enabled = true) {
  return useQuery({
    queryKey: [token, path],
    queryFn: () => api(path, token),
    enabled: Boolean(path && token && enabled),
    retry: 1
  });
}

const field = (name, label, type = 'text', extra = {}) => ({
  name, label, type, ...extra
});

const options = (...values) =>
  values.map(value => ({
    value,
    label: human(value)
  }));

const selectField = (name, label, items) =>
  field(name, label, 'select', { options: items });

const recordField = (name, label, records, describe) =>
  selectField(
    name,
    label,
    records.map(record => ({
      value: record._id,
      label: describe(record)
    }))
  );

function findName(records, id) {
  return records.find(record => record._id === id)?.name
    || id || '—';
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-icon">
        <Building2 size={25} />
      </span>
      <span>
        Society<span className="brand-accent">Pulse</span>
      </span>
    </div>
  );
}

function Status({ value }) {
  const positive = [
    'approved', 'paid', 'closed', 'confirmed',
    'checked_out', 'resolved', 'active'
  ];

  const pending = [
    'pending', 'open', 'assigned',
    'in_progress', 'checked_in'
  ];

  const danger = ['rejected', 'cancelled', 'expired', 'high'];

  const style = positive.includes(value)
    ? 'positive'
    : pending.includes(value)
      ? 'pending'
      : danger.includes(value)
        ? 'danger'
        : 'neutral';

  return (
    <span className={'status status-' + style}>
      <span className="status-dot" />
      {human(value)}
    </span>
  );
}

function Form({ fields, action, label, description }) {
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(e) {
    e.preventDefault();

    const form = e.currentTarget;
    setBusy(true);
    setMessage(null);

    try {
      const body = Object.fromEntries(new FormData(form));

      Object.keys(body).forEach(key => {
        if (key !== 'password') body[key] = body[key].trim();
      });

      const result = await action(body);

      if (result === null) {
        throw new Error('Record not found');
      }

      setMessage({
        success: true,
        text: result?.message || 'Saved successfully'
      });

      form.reset();
    } catch (error) {
      setMessage({
        success: false,
        text: error.message
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="sp-form" onSubmit={submit}>
      {description && (
        <p className="form-description">{description}</p>
      )}

      <div className="form-grid">
        {fields.map(item => (
          <label
            className={
              'field ' +
              (item.type === 'textarea' ? 'full-field' : '')
            }
            key={item.name}
          >
            <span>{item.label}</span>

            {item.type === 'select' ? (
              <select
                name={item.name}
                required
                defaultValue=""
                disabled={busy}
              >
                <option value="" disabled>
                  {item.options.length
                    ? 'Select ' + item.label.toLowerCase()
                    : 'No eligible records available'}
                </option>

                {item.options.map(option => (
                  <option
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            ) : item.type === 'textarea' ? (
              <textarea
                name={item.name}
                placeholder={'Enter ' + item.label.toLowerCase()}
                rows={3}
                required
                disabled={busy}
              />
            ) : (
              <div
                className={
                  item.type === 'password' ? 'password-wrap' : ''
                }
              >
                <input
                  name={item.name}
                  type={
                    item.type === 'password' && showPassword
                      ? 'text'
                      : item.type
                  }
                  placeholder={
                    item.placeholder ||
                    'Enter ' + item.label.toLowerCase()
                  }
                  min={item.min}
                  step={item.step}
                  minLength={item.minLength}
                  autoComplete={item.autoComplete || 'off'}
                  required
                  disabled={busy}
                />

                {item.type === 'password' && (
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                  >
                    {showPassword
                      ? <EyeOff size={18} />
                      : <Eye size={18} />}
                  </button>
                )}
              </div>
            )}
          </label>
        ))}
      </div>

      <button
        className="primary-btn"
        disabled={
          busy ||
          fields.some(
            item => item.type === 'select' && !item.options.length
          )
        }
      >
        {busy
          ? <LoaderCircle className="spin" size={18} />
          : <ArrowRight size={17} />}

        {busy ? 'Please wait...' : label}
      </button>

      {message && (
        <div
          role="status"
          className={
            'form-message ' +
            (message.success ? 'message-success' : 'message-error')
          }
        >
          {message.success
            ? <CheckCircle2 size={18} />
            : <AlertCircle size={18} />}

          {message.text}
        </div>
      )}
    </form>
  );
}

function Auth({ onLogin }) {
  const [register, setRegister] = useState(false);

  const fields = [
    ...(register
      ? [field('name', 'Full name')]
      : []),

    field('email', 'Email address', 'email', {
      autoComplete: 'email'
    }),

    field('password', 'Password', 'password', {
      autoComplete: register ? 'new-password' : 'current-password',
      ...(register ? { minLength: 8 } : {})
    }),

    ...(register
      ? [
          field('wing', 'Wing'),
          field('flatNumber', 'Flat number')
        ]
      : [])
  ];

  return (
    <main className="auth-page">
      <section className="auth-visual login-building-bg">
        <Brand />

        <div className="auth-intro">
          <div className="auth-symbol">
            <Building2 size={68} strokeWidth={1.3} />
          </div>

          <h1>
            Everyday living,
            <br />
            made simpler.
          </h1> 

          <p>
            Your society, services and community
            in one connected place.
          </p>

          <div className="auth-features">
            <span>
              <ShieldCheck size={20} />
              Secure role-based access
            </span>

            <span>
              <Wrench size={20} />
              Easy maintenance management
            </span>

            <span>
              <CalendarDays size={20} />
              Shared spaces and bookings
            </span>
          </div>
        </div>

        <small>SocietyPulse · Society Management Platform</small>
      </section>

      <section className="auth-main">
        <div className="auth-card">
          <div className="mobile-brand">
            <Brand />
          </div>

          <div className="auth-kicker">
            {register ? 'Resident registration' : 'Welcome back'}
          </div>

          <h2>
            {register
              ? 'Create your account'
              : 'Sign in to SocietyPulse'}
          </h2>

          <p className="muted">
            {register
              ? 'Enter your details for society admin approval.'
              : 'Enter your credentials to access your dashboard.'}
          </p>

          <Form
            key={String(register)}
            fields={fields}
            label={register ? 'Register' : 'Login'}
            action={async body => {
              const data = await api(
                register ? '/auth/register' : '/auth/login',
                null,
                'POST',
                body
              );

              if (!register) onLogin(data);

              return data;
            }}
          />

          <div className="auth-switch">
            {register
              ? 'Already have an account?'
              : 'New resident?'}

            <button
              className="text-btn"
              onClick={() => setRegister(!register)}
            >
              {register ? 'Back to login' : 'Register as resident'}
            </button>
          </div>

          <div className="auth-note">
            <ShieldCheck size={17} />
            Admin, residents, staff and security use the same login.
          </div>
        </div>
      </section>
    </main>
  );
}

function Records({
  title,
  query,
  columns,
  residents = [],
  staff = [],
  facilities = [],
  notices = false
}) {
  const [search, setSearch] = useState('');

  const rows = Array.isArray(query.data) ? query.data : [];

  const filtered = rows.filter(row =>
    JSON.stringify(row).toLowerCase().includes(search.toLowerCase())
  );

  function cell(row, key) {
    const value = row[key];

    if (value === undefined || value === null || value === '') {
      return '—';
    }

    if (key === 'residentId') return findName(residents, value);
    if (key === 'assignedTo') return findName(staff, value);
    if (key === 'facilityId') return findName(facilities, value);

    if (key === 'isActive') {
      return <Status value={value ? 'active' : 'inactive'} />;
    }

    if ([
      'status', 'approvalStatus', 'paymentStatus',
      'bookingStatus', 'priority', 'role'
    ].includes(key)) {
      return <Status value={value} />;
    }

    if (['totalAmount', 'hourlyRate', 'amount'].includes(key)) {
      return money(value);
    }

    if (['date', 'dueDate', 'createdAt'].includes(key)) {
      return dateText(value);
    }

    if (['entryTime', 'exitTime', 'validUntil'].includes(key)) {
      return new Date(value).toLocaleString('en-IN');
    }

    if (['_id', 'passCode', 'closureOtp'].includes(key)) {
      return (
        <button
          className="copy-value"
          onClick={() => navigator.clipboard.writeText(String(value))}
          title="Copy"
        >
          {value}
          <Copy size={14} />
        </button>
      );
    }

    return String(value);
  }

  return (
    <section className="panel records-panel">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          <p className="muted">{rows.length} records</p>
        </div>

        <div className="table-tools">
          <div className="search-box">
            <Search size={17} />
            <input
              placeholder="Search records..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <button
            className="icon-btn"
            onClick={() => query.refetch()}
            aria-label="Refresh records"
          >
            <RefreshCw size={17} />
          </button>
        </div>
      </div>

      {query.isPending ? (
        <div className="empty-state">
          <LoaderCircle className="spin" size={30} />
          Loading records...
        </div>
      ) : query.isError ? (
        <div className="empty-state">
          <AlertCircle size={30} />
          {query.error.message}
        </div>
      ) : !filtered.length ? (
        <div className="empty-state">
          <Inbox size={36} />
          <h3>No records found</h3>
          <p>Records will appear here.</p>
        </div>
      ) : notices ? (
        <div className="notice-grid">
          {filtered.map(row => (
            <article className="notice-card" key={row._id}>
              <Bell size={24} />

              <div>
                <Status value={row.category || 'general'} />
                <h3>{row.title}</h3>
                <p>{row.content}</p>
                <small>{dateText(row.createdAt)}</small>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {columns.map(key => (
                  <th key={key}>{labels[key] || human(key)}</th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filtered.map(row => (
                <tr key={row._id}>
                  {columns.map(key => (
                    <td key={key}>{cell(row, key)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ActionCard({ title, icon: Icon, fields, action, label, description }) {
  return (
    <section className="panel action-card">
      <div className="action-heading">
        <span className="action-icon">
          <Icon size={21} />
        </span>
        <h2>{title}</h2>
      </div>

      <Form
        fields={fields}
        action={action}
        label={label}
        description={description}
      />
    </section>
  );
}

function Overview({ user, query }) {
  const complaints = useRecords('/admin/complaints', user.token);
  const residents = useRecords('/admin/residents', user.token);
  const staff = useRecords('/admin/staff', user.token);

  const metrics = [
    ['residents', 'Total residents', Users, 'teal'],
    ['openTickets', 'Open complaints', ClipboardList, 'orange'],
    ['activeVisitors', 'Active visitors', ShieldCheck, 'blue'],
    ['pendingBills', 'Pending bills', ReceiptIndianRupee, 'purple']
  ];

  if (query.isPending) {
    return <div className="empty-state">Loading dashboard...</div>;
  }

  if (query.isError) {
    return (
      <div className="empty-state">
        {query.error.message}
      </div>
    );
  }

  return (
    <>
      <div className="metrics-grid">
        {metrics.map(([key, title, Icon, color]) => (
          <div className="metric-card" key={key}>
            <span className={'metric-icon metric-' + color}>
              <Icon size={25} />
            </span>

            <span className="metric-label">{title}</span>

            <strong>{query.data?.[key] ?? 0}</strong>
          </div>
        ))}
      </div>

      <div className="overview-banner">
        <div>
          <h2>Manage your society</h2>
          <p>
            Review registrations, resolve complaints and
            keep your residents informed.
          </p>
        </div>

        <NavLink className="secondary-btn" to="/module/6">
          Publish notice <ArrowRight size={16} />
        </NavLink>
      </div>

      <Records
        title="Society complaints"
        query={complaints}
        columns={[
          'residentId', 'category', 'priority',
          'assignedTo', 'status', 'createdAt'
        ]}
        residents={residents.data || []}
        staff={staff.data || []}
      />
    </>
  );
}

function Module({ item, user }) {
  const [title, path, Icon] = item;
  const query = useRecords(path, user.token);
  const qc = useQueryClient();

  const admin = user.role === 'admin';
  const resident = user.role === 'resident';

  const records = Array.isArray(query.data) ? query.data : [];

  const residentQuery = useRecords(
    '/admin/residents',
    user.token,
    admin && ['Complaints', 'Invoices'].includes(title)
  );

  const staffQuery = useRecords(
    '/admin/staff',
    user.token,
    admin && title === 'Complaints'
  );

  const facilityQuery = useRecords(
    '/facilities',
    user.token,
    resident && title === 'Bookings'
  );

  const residents = residentQuery.data || [];
  const staffList = staffQuery.data || [];
  const facilities = facilityQuery.data || [];

  const mutate = (url, method = 'POST', extra = {}) =>
    async body => {
      const target = url.replace(
        ':id',
        encodeURIComponent(body.id || '')
      );

      const result = await api(
        target,
        user.token,
        method,
        { ...body, ...extra }
      );

      if (result === null) {
        throw new Error('Record not found');
      }

      await qc.invalidateQueries({
        queryKey: [user.token]
      });

      return result;
    };

  const complaintName = r =>
    `${r.category} - ${r.description}`;

  let actions = [];
  let columns = [];

  function add(title, fields, url, method, label, description, extra = {}) {
    actions.push({
      title,
      icon: Icon,
      fields,
      action: mutate(url, method, extra),
      label,
      description
    });
  }

  if (admin && title === 'Overview') {
    return <Overview user={user} query={query} />;
  }

  if (admin && title === 'Residents') {
    add(
      'Review resident registration',
      [
        recordField('id', 'Resident', records,
          r => `${r.name} - ${r.wing}-${r.flatNumber}`),
        selectField('approvalStatus', 'Approval decision',
          options('approved', 'rejected'))
      ],
      '/admin/residents/:id/approve',
      'PATCH',
      'Update approval'
    );

    columns = [
      'name', 'email', 'wing', 'flatNumber',
      'approvalStatus', 'createdAt'
    ];
  }

  else if (admin && title === 'Staff') {
    add(
      'Create staff account',
      [
        field('name', 'Full name'),
        field('email', 'Email address', 'email'),
        field('password', 'Password', 'password', {
          minLength: 8,
          autoComplete: 'new-password'
        }),
        selectField('role', 'Role', options('staff', 'security'))
      ],
      '/admin/staff',
      'POST',
      'Create account'
    );

    columns = ['name', 'email', 'role', 'approvalStatus'];
  }

  else if (admin && title === 'Complaints') {
    add(
      'Assign complaint',
      [
        recordField(
          'id',
          'Complaint',
          records.filter(r => r.status !== 'closed'),
          complaintName
        ),
        recordField(
          'assignedTo',
          'Staff member',
          staffList.filter(
            r => r.role === 'staff' && r.approvalStatus === 'approved'
          ),
          r => r.name
        )
      ],
      '/admin/complaints/:id/assign',
      'PATCH',
      'Assign complaint'
    );

    columns = [
      'residentId', 'category', 'description',
      'priority', 'assignedTo', 'status', 'repairNotes'
    ];
  }

  else if (resident && title === 'Complaints') {
    add(
      'Raise a complaint',
      [
        selectField(
          'category',
          'Category',
          options(
            'Plumbing', 'Electrical', 'Cleaning',
            'Maintenance', 'Security', 'Other'
          )
        ),
        selectField('priority', 'Priority', options('low', 'medium', 'high')),
        field('description', 'Describe the issue', 'textarea')
      ],
      '/complaints',
      'POST',
      'Submit complaint'
    );

    columns = [
      'category', 'description', 'priority',
      'status', 'repairNotes', 'closureOtp'
    ];
  }

  else if (title === 'Invoices') {
    if (admin) {
      add(
        'Generate maintenance invoices',
        [
          field('billingMonth', 'Billing month', 'month'),
          field('totalAmount', 'Amount (₹)', 'number', {
            min: 1,
            step: '0.01'
          }),
          field('dueDate', 'Due date', 'date')
        ],
        '/admin/invoices/generate-bulk',
        'POST',
        'Generate invoices'
      );

      add(
        'Record offline payment',
        [
          recordField(
            'id', 'Unpaid invoice',
            records.filter(r => r.paymentStatus === 'pending'),
            r => `${findName(residents, r.residentId)} - ${r.billingMonth} - ${money(r.totalAmount)}`
          )
        ],
        '/admin/invoices/:id/paid',
        'PATCH',
        'Mark as paid',
        'Only record payments after confirming receipt.'
      );
    }

    columns = [
      ...(admin ? ['residentId'] : []),
      'billingMonth', 'totalAmount', 'dueDate', 'paymentStatus'
    ];
  }

  else if (title === 'Facilities') {
    if (admin) {
      add(
        'Create facility',
        [
          field('name', 'Facility name'),
          field('hourlyRate', 'Hourly rate (₹)', 'number', {
            min: 0,
            step: '0.01'
          }),
          field('description', 'Description', 'textarea')
        ],
        '/admin/facilities',
        'POST',
        'Create facility'
      );
    } else {
      add(
        'Book a facility',
        [
          recordField(
            'facilityId', 'Facility',
            records,
            r => `${r.name} - ${money(r.hourlyRate)}/hour`
          ),
          field('date', 'Booking date', 'date', { min: today() }),
          selectField(
            'startTime',
            'Start time',
            Array.from({ length: 23 }, (_, hour) => {
              const time = String(hour).padStart(2, '0') + ':00';
              return { value: time, label: time };
            })
          )
        ],
        '/facilities/book',
        'POST',
        'Book facility',
        'Each reservation is for one hour.'
      );
    }

    columns = ['name', 'description', 'hourlyRate', 'isActive'];
  }

  else if (title === 'Bookings') {
    add(
      'Cancel a booking',
      [
        recordField(
          'id', 'Booking',
          records,
          r => `${findName(facilities, r.facilityId)} - ${r.date} - ${r.startTime}`
        )
      ],
      '/facilities/bookings/:id',
      'DELETE',
      'Cancel booking'
    );

    columns = [
      'facilityId', 'date', 'startTime',
      'endTime', 'amount', 'bookingStatus'
    ];
  }

  else if (title === 'Notices') {
    if (admin) {
      add(
        'Publish society notice',
        [
          field('title', 'Notice title'),
          selectField('category', 'Category',
            options('general', 'event', 'maintenance', 'urgent')),
          field('content', 'Notice message', 'textarea')
        ],
        '/admin/notices',
        'POST',
        'Publish notice'
      );
    }

    columns = ['title', 'category', 'content', 'createdAt'];
  }

  else if (title === 'Visitor passes') {
    add(
      'Generate visitor pass',
      [
        field('visitorName', 'Visitor name'),
        field('visitorPhone', 'Phone number', 'tel'),
        field('purpose', 'Purpose of visit', 'textarea')
      ],
      '/visitors/pass',
      'POST',
      'Generate pass',
      'Share the pass ID and pass code with your visitor.'
    );

    columns = [
      'visitorName', 'visitorPhone', 'purpose',
      '_id', 'passCode', 'status',
      'validUntil', 'entryTime', 'exitTime'
    ];
  }

  else if (title === 'Tasks') {
    add(
      'Start assigned task',
      [
        recordField(
          'id', 'Assigned complaint',
          records.filter(r => r.status === 'assigned'),
          complaintName
        ),
        field('repairNotes', 'Work notes', 'textarea')
      ],
      '/staff/tasks/:id/status',
      'PATCH',
      'Start task',
      undefined,
      { status: 'in_progress' }
    );

    add(
      'Resolve ongoing task',
      [
        recordField(
          'id', 'Task in progress',
          records.filter(r => r.status === 'in_progress'),
          complaintName
        ),
        field('repairNotes', 'Repair notes', 'textarea')
      ],
      '/staff/tasks/:id/status',
      'PATCH',
      'Mark resolved',
      undefined,
      { status: 'resolved' }
    );

    add(
      'Close resolved task',
      [
        recordField(
          'id', 'Resolved task',
          records.filter(r => r.status === 'resolved'),
          complaintName
        ),
        field('otp', 'Resident closure OTP')
      ],
      '/staff/tasks/:id/close',
      'POST',
      'Verify OTP and close'
    );

    columns = [
      'category', 'description',
      'priority', 'status', 'repairNotes'
    ];
  }

  else if (title === 'Visitors') {
    add(
      'Verify visitor entry',
      [
        field('id', 'Visitor pass ID'),
        field('passCode', 'Pass code')
      ],
      '/security/verify-pass',
      'POST',
      'Verify and check in'
    );

    add(
      'Record visitor exit',
      [
        recordField(
          'id', 'Checked-in visitor',
          records,
          r => r.visitorName
        )
      ],
      '/security/visitors/:id/exit',
      'PATCH',
      'Check out visitor'
    );

    columns = [
      'visitorName', 'visitorPhone',
      'purpose', 'status', 'entryTime'
    ];
  }

  else if (title === 'Attendance') {
    return (
      <div className="attendance-wrap">
        <section className="panel attendance-card">
          <div className="attendance-icon">
            <Clock size={38} />
          </div>

          <h2>Mark attendance</h2>
          <p className="muted">{dateText(new Date())}</p>

          <Form
            fields={[]}
            action={mutate('/staff/attendance')}
            label="Record check-in / check-out"
            description="The first submission records arrival. The next records departure."
          />
        </section>
      </div>
    );
  }

  return (
    <>
      {actions.length > 0 && (
        <div
          className={
            'actions-grid ' +
            (actions.length === 1 ? 'single-action' : '')
          }
        >
          {actions.map(action => (
            <ActionCard key={action.title} {...action} />
          ))}
        </div>
      )}

      <Records
        title={title === 'Notices' ? 'Society notice board' : title}
        query={query}
        columns={columns}
        residents={residents}
        staff={staffList}
        facilities={facilities}
        notices={title === 'Notices'}
      />
    </>
  );
}

function Dashboard({ user, logout }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const items = menus[user.role];

  const initials = user.name
    .split(' ')
    .map(word => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="dashboard">
      {mobileOpen && (
        <button
          className="sidebar-overlay"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
        />
      )}

      <aside
        className={'sidebar ' + (mobileOpen ? 'sidebar-open' : '')}
      >
        <div className="sidebar-top">
          <Brand />

          <button
            className="mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X size={22} />
          </button>
        </div>

        <div className="side-role">
          <span className="side-role-dot" />
          {roles[user.role]}
        </div>

        <nav>
          {items.map(([title, path, Icon], index) => (
            <NavLink
              key={index}
              to={'/module/' + index}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                'nav-item ' + (isActive ? 'nav-active' : '')
              }
            >
              <Icon size={20} />
              {title}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="side-account">
            <span className="side-avatar">{initials}</span>

            <div>
              <strong>{user.name}</strong>
              <small>{roles[user.role]}</small>
            </div>
          </div>

          <button className="logout-btn" onClick={logout}>
            <LogOut size={19} />
            Logout
          </button>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-title">
            <button
              className="icon-btn mobile-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={23} />
            </button>

            <strong>{roles[user.role]} Panel</strong>
          </div>

          <div className="profile">
            <span className="profile-avatar">{initials}</span>

            <div>
              <strong>{user.name}</strong>
              <small>{roles[user.role]}</small>
            </div>
          </div>
        </header>

        <main className="main-content">
          <header className="page-heading">
            <div>
              <h1>Welcome, {user.name}</h1>
              <p>Manage your society in one place.</p>
            </div>

            <span className="today">
              <CalendarDays size={17} />
              {dateText(new Date())}
            </span>
          </header>

          <Routes>
            {items.map((item, index) => (
              <Route
                key={index}
                path={'/module/' + index}
                element={
                  <Module
                    key={user.role + '-' + index}
                    item={item}
                    user={user}
                  />
                }
              />
            ))}

            <Route
              path="*"
              element={<Navigate to="/module/0" replace />}
            />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const user = useSelector(state => state.session.user);
  const dispatch = useDispatch();
  const qc = useQueryClient();
  const navigate = useNavigate();

  function login(data) {
    if (!menus[data.role]) {
      throw new Error('Unknown account role');
    }

    qc.clear();
    dispatch(setUser(data));
    navigate('/module/0', { replace: true });
  }

  function logout() {
    qc.clear();
    dispatch(setUser(null));
    navigate('/', { replace: true });
  }

  if (!user) {
    return <Auth onLogin={login} />;
  }

  return <Dashboard user={user} logout={logout} />;
}