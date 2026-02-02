/** @type {import('tailwindcss').Config} */
module.exports = {
	darkMode: ['class'],
	content: [
		'./pages/**/*.{ts,tsx}',
		'./components/**/*.{ts,tsx}',
		'./app/**/*.{ts,tsx}',
		'./src/**/*.{ts,tsx}',
	],
	theme: {
		container: {
			center: true,
			padding: '2rem',
			screens: {
				'2xl': '1400px',
			},
		},
		extend: {
			colors: {
				border: 'hsl(var(--border))',
				input: 'hsl(var(--input))',
				ring: 'hsl(var(--ring))',
				background: 'hsl(var(--background))',
				foreground: 'hsl(var(--foreground))',
				// Cores baseadas no Logo Med Briefing
				primary: {
					50: '#E8FAF8',
					100: '#D1F5F1',
					200: '#A3EBE3',
					300: '#75E1D5',
					400: '#5CD9CB',
					500: '#4ECDC4', // Turquesa principal do logo
					600: '#3DB8AF',
					700: '#2D9A93',
					800: '#1E7C77',
					900: '#0F5E5B',
					DEFAULT: '#4ECDC4',
					foreground: '#ffffff',
				},
				secondary: {
					50: '#F5F7FA',
					100: '#E8ECF0',
					200: '#D1D9E0',
					300: '#B4C1CC',
					400: '#8E9EAB',
					500: '#6B7B8A', // Cinza azulado do logo
					600: '#566570',
					700: '#414E56',
					800: '#2D373D',
					900: '#1A2024',
					DEFAULT: '#E8ECF0',
					foreground: '#1A2024',
				},
				// Turquesa claro para destaque
				accent: {
					50: '#E8FAF8',
					100: '#D1F5F1',
					200: '#A3EBE3',
					300: '#75E1D5',
					400: '#5CD9CB',
					500: '#4ECDC4',
					600: '#3DB8AF',
					700: '#2D9A93',
					800: '#1E7C77',
					900: '#0F5E5B',
					DEFAULT: 'hsl(var(--accent))',
					foreground: 'hsl(var(--accent-foreground))',
				},
				success: {
					50: '#E8FAF8',
					100: '#D1F5F1',
					500: '#3DB8AF',
					600: '#2D9A93',
					DEFAULT: '#3DB8AF',
				},
				warning: {
					50: '#FFF8E6',
					500: '#F5A623',
					DEFAULT: '#F5A623',
				},
				error: {
					50: '#FEF2F2',
					500: '#EF4444',
					DEFAULT: '#EF4444',
				},
				neutral: {
					50: '#F5F7FA', // Fundo claro do logo
					100: '#E8ECF0',
					200: '#D1D9E0',
					300: '#B4C1CC',
					400: '#8E9EAB',
					500: '#6B7B8A', // Cinza do logo
					600: '#566570',
					700: '#414E56',
					800: '#2D373D', // Sidebar escura
					900: '#1A2024',
				},
				destructive: {
					DEFAULT: 'hsl(var(--destructive))',
					foreground: 'hsl(var(--destructive-foreground))',
				},
				muted: {
					DEFAULT: 'hsl(var(--muted))',
					foreground: 'hsl(var(--muted-foreground))',
				},
				popover: {
					DEFAULT: 'hsl(var(--popover))',
					foreground: 'hsl(var(--popover-foreground))',
				},
				card: {
					DEFAULT: 'hsl(var(--card))',
					foreground: 'hsl(var(--card-foreground))',
				},
			},
			borderRadius: {
				lg: 'var(--radius)',
				md: 'calc(var(--radius) - 2px)',
				sm: 'calc(var(--radius) - 4px)',
			},
			keyframes: {
				'accordion-down': {
					from: { height: 0 },
					to: { height: 'var(--radix-accordion-content-height)' },
				},
				'accordion-up': {
					from: { height: 'var(--radix-accordion-content-height)' },
					to: { height: 0 },
				},
			},
			animation: {
				'accordion-down': 'accordion-down 0.2s ease-out',
				'accordion-up': 'accordion-up 0.2s ease-out',
			},
		},
	},
	plugins: [require('tailwindcss-animate')],
}
