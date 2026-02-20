import { Truck, Video, Stethoscope, Tablet, FileText, HeartPulse } from 'lucide-react';

const Services = () => {
    const services = [
        {
            title: 'Prescription Delivery',
            desc: 'Upload your doctor’s prescription securely. We verify, pack, and deliver your medication directly to your doorstep in tamper-proof packaging.',
            icon: Truck,
            classes: 'bg-blue-50 text-blue-500'
        },
        {
            title: 'Online Consultation',
            desc: 'Connect with certified pharmacists and doctors for quick consultations. Get expert advice on drug interactions, dosage, and minor ailments.',
            icon: Video,
            classes: 'bg-purple-50 text-purple-500'
        },
        {
            title: 'Health Management',
            desc: 'Comprehensive chronic disease management support. Set refill reminders, track vitals, and get personalized lifestyle tips.',
            icon: Stethoscope,
            classes: 'bg-green-50 text-green-500'
        },
        {
            title: 'OTC Medications',
            desc: 'Browse thousands of over-the-counter products including pain relief, supplements, skincare, and first-aid essentials.',
            icon: Tablet,
            classes: 'bg-orange-50 text-orange-500'
        },
        {
            title: 'Medical Records',
            desc: 'Keep all your medical history, prescriptions, and test results in one secure digital vault, accessible whenever you need them.',
            icon: FileText,
            classes: 'bg-cyan-50 text-cyan-500'
        },
        {
            title: 'Emergency Response',
            desc: '24/7 priority service for urgent medication needs. Our network of partner pharmacies ensures you are never out of options.',
            icon: HeartPulse,
            classes: 'bg-red-50 text-red-500'
        }
    ];

    return (
        <div className="container mx-auto px-6 py-12">
            <div className="text-center max-w-3xl mx-auto mb-16">
                <h1 className="text-4xl md:text-5xl font-bold mb-6 text-gray-900">Our Services</h1>
                <p className="text-xl text-gray-600">
                    We bridge the gap between patients and quality healthcare through innovative technology and logistics.
                </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                {services.map((s, i) => (
                    <div key={i} className="glass-card p-8 hover:bg-white/80 group">
                        <div className={`w-14 h-14 rounded-2xl ${s.classes} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
                            <s.icon size={28} />
                        </div>
                        <h3 className="text-2xl font-bold mb-4 text-gray-800">{s.title}</h3>
                        <p className="text-gray-600 leading-relaxed mb-6">
                            {s.desc}
                        </p>
                        <button className="text-primary font-semibold group-hover:underline">Learn more &rarr;</button>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Services;
