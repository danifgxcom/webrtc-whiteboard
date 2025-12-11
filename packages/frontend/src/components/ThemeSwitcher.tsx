import { useState, useEffect } from 'react';

type Theme = 'light' | 'dark' | 'modern';

export function ThemeSwitcher() {
  const [theme, setTheme] = useState<Theme>(() => {
    // Get from localStorage or default to light
    const savedTheme = localStorage.getItem('theme') as Theme;
    return savedTheme || 'light';
  });

  useEffect(() => {
    // Apply theme to document root
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const themes: { value: Theme; label: string; icon: string }[] = [
    { value: 'light', label: 'Light', icon: '☀️' },
    { value: 'dark', label: 'Dark', icon: '🌙' },
    { value: 'modern', label: 'Modern', icon: '✨' },
  ];

  return (
    <div className="theme-switcher">
      <div className="theme-switcher-label">Theme:</div>
      <div className="theme-switcher-buttons">
        {themes.map((t) => (
          <button
            key={t.value}
            className={`theme-btn ${theme === t.value ? 'active' : ''}`}
            onClick={() => setTheme(t.value)}
            title={t.label}
          >
            <span className="theme-icon">{t.icon}</span>
            <span className="theme-label">{t.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
