import {useId} from 'react';

const bolt =
    'M63.7076 110.284C60.8481 113.885 55.0502 111.912 54.9813 107.314L53.9738 40.0627L99.1935 40.0627C107.384 40.0627 111.952 49.5228 106.859 55.9374L63.7076 110.284Z';
const upper =
    'M45.317 2.07103C48.1765 -1.53037 53.9745 0.442937 54.0434 5.041L54.4849 72.2922H9.83113C1.64038 72.2922 -2.92775 62.8321 2.1655 56.4175L45.317 2.07103Z';

/** The Supabase mark (a trademark of Supabase Inc.), used to identify the integration. */
export function SupabaseMark({size = 18}: {size?: number}) {
    // Gradient ids must be unique: several marks can render in the same document.
    const id = useId().replace(/:/g, '');
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 109 113"
            fill="none"
            aria-hidden="true"
            focusable="false"
        >
            <path d={bolt} fill={`url(#${id}-a)`} />
            <path d={bolt} fill={`url(#${id}-b)`} fillOpacity="0.2" />
            <path d={upper} fill="#3ECF8E" />
            <defs>
                <linearGradient
                    id={`${id}-a`}
                    x1="53.9738"
                    y1="54.974"
                    x2="94.1635"
                    y2="71.8295"
                    gradientUnits="userSpaceOnUse"
                >
                    <stop stopColor="#249361" />
                    <stop offset="1" stopColor="#3ECF8E" />
                </linearGradient>
                <linearGradient
                    id={`${id}-b`}
                    x1="36.1558"
                    y1="30.578"
                    x2="54.4844"
                    y2="65.0806"
                    gradientUnits="userSpaceOnUse"
                >
                    <stop />
                    <stop offset="1" stopOpacity="0" />
                </linearGradient>
            </defs>
        </svg>
    );
}
