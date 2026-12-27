import SupportContent from '@/components/SupportContent';
import { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'Support this project',
    description: 'CURBSIDE unterstützen: Spenden via PayPal oder Partner werden und Werbung auf CURBSIDE anfragen.',
    alternates: { canonical: '/support/' },
};

export default function SupportPage() {
    return <SupportContent />;
}
