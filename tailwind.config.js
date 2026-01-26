/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                primary: {
                    DEFAULT: '#4DA6FF',
                    dark: '#2a8ae6',
                    light: '#e6f4ff',
                },
            },
        },
    },
    plugins: [],
}
