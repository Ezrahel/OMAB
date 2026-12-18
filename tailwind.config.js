/** @type {import('tailwindcss').Config} */
export default {
    content: ['./index.html', './src/**/*.{js,jsx}'],
    theme: {
        extend: {
            fontFamily: {
                sans: ['Geist', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
                mono: ['"Geist Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
            },
            colors: {
                // OMAB brand: sky blue on white. Neutrals carry a faint sky tint so the UI reads blue-and-white, not grey.
                ink: { DEFAULT: '#0f1d28', soft: '#34444f' },
                muted: '#5f6f7d',
                line: { DEFAULT: '#e1eaf0', strong: '#c9d7e1' },
                surface: '#f4f9fd',
                subtle: '#e9f3fa',
                // Sky blue ramp built on the logo colour (#45b0e0 = 400).
                //   400  brand surfaces, logo mark, decorative accents (use dark text on it)
                //   600  buttons and links with white text (4.87:1 on white, WCAG AA)
                brand: {
                    50: '#e8f5fc',
                    100: '#d3ecf9',
                    200: '#a9daf2',
                    300: '#76c5ea',
                    400: '#45b0e0',
                    500: '#1f97d0',
                    600: '#0a77b4',
                    700: '#0b5a87',
                    800: '#0e4a6d',
                    900: '#103d59',
                },
                primary: { DEFAULT: '#0a77b4', dark: '#0b5a87', light: '#e8f5fc' },
            },
            borderRadius: {
                DEFAULT: '6px',
                md: '8px',
                lg: '10px',
                xl: '14px',
            },
            boxShadow: {
                xs: '0 1px 2px rgba(23, 24, 26, 0.06)',
                sm: '0 1px 3px rgba(23, 24, 26, 0.10)',
                pop: '0 12px 32px -8px rgba(23, 24, 26, 0.18), 0 0 0 1px rgba(23, 24, 26, 0.06)',
            },
            letterSpacing: {
                tightish: '-0.01em',
                tight: '-0.02em',
                tighter: '-0.035em',
            },
            maxWidth: {
                page: '1200px',
            },
            transitionTimingFunction: {
                enter: 'cubic-bezier(0.2, 0, 0, 1)',
            },
            keyframes: {
                'fade-up': {
                    from: { opacity: '0', transform: 'translateY(14px)' },
                    to: { opacity: '1', transform: 'translateY(0)' },
                },
                float: {
                    '0%, 100%': { transform: 'translateY(0)' },
                    '50%': { transform: 'translateY(-6px)' },
                },
            },
            animation: {
                // `both` keeps staggered items hidden until their delay elapses.
                'fade-up': 'fade-up 0.8s cubic-bezier(0.16, 1, 0.3, 1) both',
                float: 'float 6s ease-in-out infinite',
            },
        },
    },
    plugins: [],
};
