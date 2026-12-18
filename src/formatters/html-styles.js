import { BASE_CSS } from './shared-styles.js';

export const HTML_CSS = `    :root {
      color-scheme: dark;
      --page-bg: linear-gradient(135deg, #0a0a0f 0%, #13131a 50%, #0f1419 100%);
      --text: #f8fafc;
      --heading: #f8fafc;
      --text-soft: #cbd5e1;
      --muted: #94a3b8;
      --faint: #64748b;
      --header-text: #ffffff;
      --surface-1: #13131a;
      --surface-2: #1a1a24;
      --header-end: #202535;
      --code-bg-1: #0a0a0f;
      --code-bg-2: #13131a;
      --accent: #6366f1;
      --link: #a5f3fc;
      --success: #10b981;
      --warning-text: #fcd34d;
      --shadow: rgba(0, 0, 0, 0.4);
      --shadow-inset: rgba(0, 0, 0, 0.3);
    }

    @media (prefers-color-scheme: light) {
      :root {
        color-scheme: light;
        --page-bg: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 50%, #eef2ff 100%);
        --text: #0f172a;
        --heading: #0f172a;
        --text-soft: #334155;
        --muted: #475569;
        --faint: #64748b;
        --header-text: #0f172a;
        --surface-1: #ffffff;
        --surface-2: #f8fafc;
        --header-end: #eef2ff;
        --code-bg-1: #f1f5f9;
        --code-bg-2: #e2e8f0;
        --accent: #4f46e5;
        --link: #0e7490;
        --success: #047857;
        --warning-text: #92400e;
        --shadow: rgba(15, 23, 42, 0.08);
        --shadow-inset: rgba(15, 23, 42, 0.06);
      }
    }

    ${BASE_CSS}

    .container { max-width: 1200px; margin: 0 auto; padding: 2rem; position: relative; z-index: 1; }

    header {
      background: linear-gradient(135deg, var(--surface-2) 0%, var(--header-end) 100%);
      color: var(--header-text);
      padding: 3rem 2rem;
      margin: -2rem -2rem 3rem -2rem;
      border-radius: 0;
      box-shadow: 0 12px 32px var(--shadow);
      text-align: center;
      border-bottom: 1px solid rgba(99, 102, 241, 0.2);
      animation: fadeInDown 0.6s ease;
    }

    header h1 {
      font-size: 2.618rem;
      margin-bottom: 0.75rem;
      font-weight: 700;
      letter-spacing: -0.5px;
    }

    header p {
      font-size: 0.875rem;
      opacity: 0.75;
      letter-spacing: 0.5px;
    }

    nav {
      background: linear-gradient(135deg, var(--surface-1) 0%, var(--surface-2) 100%);
      padding: 1.5rem;
      margin-bottom: 2rem;
      border-radius: 0.875rem;
      box-shadow: 0 8px 32px var(--shadow);
      border: 1px solid rgba(99, 102, 241, 0.1);
      backdrop-filter: blur(10px);
      animation: fadeInUp 0.6s ease;
    }

    nav h2 {
      font-size: 1.25rem;
      margin-bottom: 1rem;
      color: var(--accent);
      font-weight: 700;
    }

    nav ul { list-style: none; }

    nav li { margin: 0.5rem 0; }

    nav a {
      color: var(--link);
      text-decoration: none;
      transition: all 0.2s ease;
      font-weight: 500;
      display: inline-block;
      padding: 0.375rem 0;
      border-bottom: 2px solid transparent;
    }

    nav a:hover {
      color: var(--accent);
      border-bottom-color: var(--accent);
    }

    .file-section {
      background: linear-gradient(135deg, var(--surface-1) 0%, var(--surface-2) 100%);
      padding: 2rem;
      margin-bottom: 1.5rem;
      border-radius: 0.875rem;
      box-shadow: 0 8px 32px var(--shadow);
      border: 1px solid rgba(99, 102, 241, 0.1);
      transition: all 0.3s ease;
      animation: fadeInUp 0.6s ease;
    }

    .file-section:hover {
      border-color: rgba(99, 102, 241, 0.2);
      box-shadow: 0 12px 48px rgba(99, 102, 241, 0.15);
      transform: translateY(-2px);
    }

    .file-section h2 {
      color: var(--heading);
      margin-bottom: 0.75rem;
      padding-bottom: 0.75rem;
      border-bottom: 2px solid rgba(99, 102, 241, 0.2);
      font-size: 1.618rem;
      font-weight: 700;
    }

    .file-path {
      color: var(--muted);
      font-size: 0.8125rem;
      font-family: 'Courier New', monospace;
      margin-bottom: 1.5rem;
      font-weight: 500;
      letter-spacing: 0.5px;
    }

    .subsection { margin-top: 2rem; }

    .subsection h3 {
      color: var(--accent);
      margin-bottom: 1rem;
      font-size: 1.25rem;
      font-weight: 700;
      letter-spacing: -0.3px;
    }

    .item {
      background: rgba(99, 102, 241, 0.05);
      padding: 1.5rem;
      margin-bottom: 1rem;
      border-radius: 0.5rem;
      transition: all 0.3s ease;
      border: 1px solid rgba(99, 102, 241, 0.1);
      border-left: 4px solid #6366f1;
    }

    .item:hover {
      background: rgba(99, 102, 241, 0.1);
      border-color: rgba(99, 102, 241, 0.2);
      box-shadow: 0 4px 12px rgba(99, 102, 241, 0.1);
      transform: translateX(4px);
    }

    .item h4 {
      color: var(--heading);
      margin-bottom: 0.75rem;
      font-family: 'Courier New', monospace;
      font-weight: 600;
    }

    .meta {
      color: var(--muted);
      font-size: 0.8125rem;
      margin-bottom: 0.75rem;
      font-weight: 500;
    }

    .description {
      margin: 0.75rem 0;
      font-style: italic;
      color: var(--text-soft);
    }

    .params, .returns { margin: 0.75rem 0; }

    .params h5, .returns h5 {
      color: var(--success);
      font-size: 0.875rem;
      margin-bottom: 0.75rem;
      margin-top: 1rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .param-item {
      background: rgba(16, 185, 129, 0.05);
      padding: 0.75rem 1rem;
      margin: 0.375rem 0;
      border-radius: 0.375rem;
      font-size: 0.875rem;
      border: 1px solid rgba(16, 185, 129, 0.15);
      border-left: 3px solid #10b981;
      transition: all 0.2s ease;
    }

    .param-item:hover {
      background: rgba(16, 185, 129, 0.1);
      border-color: rgba(16, 185, 129, 0.3);
    }

    .param-name {
      color: var(--success);
      font-weight: bold;
      font-family: 'Courier New', monospace;
    }

    .param-flag {
      color: var(--muted);
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .method-badge {
      display: inline-block;
      padding: 0.375rem 0.75rem;
      border-radius: 0.375rem;
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
      color: white;
      box-shadow: 0 4px 12px rgba(99, 102, 241, 0.3);
      transition: all 0.2s ease;
    }

    .method-badge:hover {
      box-shadow: 0 6px 16px rgba(99, 102, 241, 0.4);
      transform: translateY(-2px);
    }

    .code-block {
      background: linear-gradient(135deg, var(--code-bg-1) 0%, var(--code-bg-2) 100%);
      color: var(--link);
      padding: 1.5rem;
      border-radius: 0.5rem;
      overflow-x: auto;
      margin: 0.75rem 0;
      font-family: 'Courier New', monospace;
      font-size: 0.875rem;
      border: 1px solid rgba(99, 102, 241, 0.1);
      box-shadow: inset 0 2px 8px var(--shadow-inset);
      white-space: pre;
    }

    .throws h5, .see h5 {
      color: var(--success);
      font-size: 0.875rem;
      margin-bottom: 0.75rem;
      margin-top: 1rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .deprecated {
      background: rgba(245, 158, 11, 0.1);
      border: 1px solid rgba(245, 158, 11, 0.3);
      border-left: 3px solid #f59e0b;
      border-radius: 0.375rem;
      color: var(--warning-text);
      padding: 0.5rem 1rem;
      margin: 0.75rem 0;
      font-size: 0.875rem;
    }

    .example-caption {
      color: var(--muted);
      font-size: 0.8125rem;
      font-style: italic;
      margin-top: 0.75rem;
    }

    .item a { color: var(--link); }

    footer {
      text-align: center;
      padding: 1.5rem;
      color: var(--faint);
      font-size: 0.8125rem;
      margin-top: 3rem;
      border-top: 1px solid rgba(99, 102, 241, 0.1);
    }`;
