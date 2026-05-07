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
				// Pabau Brand — escala derivada de #1AB4D7
				primary: {
					50: '#E6F7FB',
					100: '#CCEFF7',
					200: '#99E0EF',
					300: '#66D0E7',
					400: '#33C1DF',
					500: '#1AB4D7', // brand principal
					600: '#0D8FAD', // brand dark (hover)
					700: '#0A7589',
					800: '#075866',
					900: '#053C44',
					DEFAULT: '#1AB4D7',
					foreground: '#FFFFFF',
				},
				// Cinza Pabau — escala derivada de #6B7A7D
				secondary: {
					50: '#F0F8FA',
					100: '#E0F7FB',
					200: '#C7DDE2',
					300: '#A8C0C7',
					400: '#8A9DA4',
					500: '#6B7A7D', // muted
					600: '#525E61',
					700: '#414749', // gray principal (texto)
					800: '#2E3334',
					900: '#1B1F20',
					DEFAULT: '#E0F7FB',
					foreground: '#414749',
				},
				accent: {
					50: '#E6F7FB',
					100: '#CCEFF7',
					200: '#99E0EF',
					300: '#66D0E7',
					400: '#33C1DF',
					500: '#1AB4D7',
					600: '#0D8FAD',
					700: '#0A7589',
					800: '#075866',
					900: '#053C44',
					DEFAULT: 'hsl(var(--accent))',
					foreground: 'hsl(var(--accent-foreground))',
				},
				success: {
					50: '#DCFCE7',
					100: '#BBF7D0',
					500: '#22C55E',
					600: '#16A34A',
					DEFAULT: '#22C55E',
				},
				warning: {
					50: '#FEF3C7',
					100: '#FDE68A',
					500: '#F59E0B',
					600: '#D97706',
					DEFAULT: '#F59E0B',
				},
				error: {
					50: '#FEE2E2',
					100: '#FECACA',
					500: '#EF4444',
					600: '#DC2626',
					DEFAULT: '#EF4444',
				},
				// Mapeamento neutral para tokens Pabau
				// neutral-50 => bg de página, neutral-100 => bordas, neutral-500 => muted, neutral-700 => texto
				neutral: {
					50: '#F0F8FA',  // bg-page (era #F5F7FA)
					100: '#E0F7FB', // border (era #E8ECF0)
					200: '#C7DDE2',
					300: '#A8C0C7',
					400: '#8A9DA4',
					500: '#6B7A7D', // muted text
					600: '#525E61',
					700: '#414749', // gray text principal
					800: '#2E3334',
					900: '#1B1F20',
				},
				// Tokens Pabau diretos (uso opcional via classes brand-*, surface-*)
				brand: {
					DEFAULT: '#1AB4D7',
					dark: '#0D8FAD',
				},
				gray: {
					DEFAULT: '#414749',
					muted: '#6B7A7D',
				},
				surface: {
					DEFAULT: '#FFFFFF',
					bg: '#F0F8FA',
					border: '#E0F7FB',
				},
				semantic: {
					'success-bg': '#DCFCE7',
					'error-bg': '#FEE2E2',
					'warn-bg': '#FEF3C7',
					'info-bg': '#E0F7FB',
					'purple-bg': '#EDE9FE',
					purple: '#8B5CF6',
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
			// Border radius mapeado para tokens Pabau
			// Maioria das classes (rounded, rounded-md, rounded-lg, rounded-xl) viram 14px (--r)
			// rounded-2xl/3xl viram 24px (--r-lg)
			// rounded-sm vira 4px (--r-sm)
			// rounded-full mantém 9999px
			borderRadius: {
				none: '0',
				sm: '4px',
				DEFAULT: '14px',
				md: '14px',
				lg: '14px',
				xl: '14px',
				'2xl': '24px',
				'3xl': '24px',
				full: '9999px',
			},
			// Shadows mapeadas para tokens Pabau
			boxShadow: {
				none: 'none',
				xs: '0 1px 2px rgba(65,71,73,0.05)',
				sm: '0 1px 3px rgba(65,71,73,0.1), 0 1px 2px rgba(65,71,73,0.06)',
				DEFAULT: '0 4px 6px rgba(65,71,73,0.07), 0 2px 4px rgba(65,71,73,0.06)',
				md: '0 4px 6px rgba(65,71,73,0.07), 0 2px 4px rgba(65,71,73,0.06)',
				lg: '0 4px 6px rgba(65,71,73,0.07), 0 2px 4px rgba(65,71,73,0.06)',
				xl: '0 20px 25px rgba(65,71,73,0.1), 0 10px 10px rgba(65,71,73,0.04)',
				'2xl': '0 20px 25px rgba(65,71,73,0.1), 0 10px 10px rgba(65,71,73,0.04)',
				inner: 'inset 0 2px 4px 0 rgba(65,71,73,0.05)',
			},
			fontFamily: {
				sans: ['Satoshi', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'system-ui', 'sans-serif'],
				mono: ['"DM Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
			},
			transitionDuration: {
				DEFAULT: '200ms',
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
