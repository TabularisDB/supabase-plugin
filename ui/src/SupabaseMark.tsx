/** Generic cloud database mark. It is not the Supabase logo. */
export function SupabaseMark({size = 18}: {size?: number}) {
    return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <ellipse cx="10" cy="5" rx="6" ry="2.5" stroke="currentColor" strokeWidth="1.5" />
            <path
                d="M4 5v10c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V5M4 10c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5"
                stroke="currentColor"
                strokeWidth="1.5"
            />
        </svg>
    );
}
