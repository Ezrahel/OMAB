import { ArrowRight, Truck, ShieldCheck, MapPin, Star, MessageCircle, Heart, ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const Home = () => {
    // FAQ State
    const [openFaq, setOpenFaq] = useState(null);
    const { user, profile } = useAuth();

    // Determine Dashboard Link
    const dashboardLink = profile?.role === 'pharmacy' ? '/pharmacy' :
        profile?.role === 'admin' ? '/admin' : '/customer';

    const toggleFaq = (index) => {
        setOpenFaq(openFaq === index ? null : index);
    };

    const faqs = [
        {
            q: "Do I need a prescription for all medicines?",
            a: "Prescriptions are required for prescription-only medicines (POM). Over-the-counter (OTC) products do not require one."
        },
        {
            q: "How long does delivery take?",
            a: "Delivery within Lagos is same-day or next-day. Nationwide delivery typically takes 2-4 business days."
        },
        {
            q: "Can I return products?",
            a: "Due to safety regulations, we cannot accept returns on medicines once delivered, unless they are damaged or incorrect."
        },
        {
            q: "Are the medicines genuine?",
            a: "Yes, we source directly from managed manufacturers and certified distributors to ensure 100% authenticity."
        },
        {
            q: "Do you offer bulk discounts?",
            a: "Yes, we have special pricing for pharmacies, hospitals, and clinics. Please contact our sales team for more information."
        }
    ];

    return (
        <div className="space-y-24">
            {/* Hero Section */}
            <section className="container mx-auto px-6 pt-10 grid md:grid-cols-2 gap-12 items-center">
                <div className="space-y-8 relative z-10">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 text-primary text-sm font-semibold border border-blue-100">
                        <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                        #1 Online Pharmacy in Nigeria
                    </div>
                    <h1 className="text-4xl sm:text-5xl md:text-7xl font-bold text-gray-900 leading-[1.1] sm:leading-tight">
                        Your Health, <br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-cyan-400">
                            Delivered.
                        </span>
                    </h1>
                    <p className="text-xl text-gray-600 max-w-lg leading-relaxed">
                        Access prescription medicines, over-the-counter products, and expert medical advice from the comfort of your home. Fast, secure, and reliable.
                    </p>
                    <div className="flex flex-wrap gap-4">
                        {user ? (
                            <Link to={dashboardLink} className="btn btn-primary gap-2">
                                Go to Dashboard <ArrowRight size={20} />
                            </Link>
                        ) : (
                            <Link to="/register/customer" className="btn btn-primary gap-2">
                                Get Started <ArrowRight size={20} />
                            </Link>
                        )}

                        {!user && (
                            <Link to="/register/pharmacy" className="btn btn-glass">
                                Partner with Us
                            </Link>
                        )}
                    </div>
                </div>

                <div className="relative h-[500px] w-full hidden md:block">
                    {/* Abstract Liquid Shapes */}
                    <div className="absolute top-10 right-10 w-64 h-64 bg-blue-400 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob"></div>
                    <div className="absolute top-10 right-10 w-64 h-64 bg-cyan-400 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-2000"></div>
                    <div className="absolute -bottom-8 left-20 w-64 h-64 bg-purple-300 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-4000"></div>

                    {/* Glass Cards in Hero */}
                    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 glass-card p-6 z-10 rotate-[-5deg]">
                        <div className="flex items-center gap-4 mb-4">
                            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center text-red-500">
                                <ShieldCheck />
                            </div>
                            <div>
                                <h4 className="font-bold">100% Genuine</h4>
                                <p className="text-sm text-gray-500">Certified Suppliers</p>
                            </div>
                        </div>
                        <div className="h-2 bg-gray-100 rounded-full w-full mb-2">
                            <div className="h-full bg-red-400 rounded-full w-3/4"></div>
                        </div>
                    </div>

                    <div className="absolute bottom-20 right-20 w-72 glass-card p-6 z-20 rotate-[5deg]">
                        <div className="flex items-center gap-4 mb-4">
                            <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center text-green-600">
                                <Truck />
                            </div>
                            <div>
                                <h4 className="font-bold">Express Delivery</h4>
                                <p className="text-sm text-gray-500">Same-day in Lagos</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Services Grid */}
            <section className="container mx-auto px-6">
                <div className="text-center max-w-2xl mx-auto mb-16">
                    <h2 className="text-3xl font-bold mb-4">Why Choose OMAB?</h2>
                    <p className="text-gray-600">We integrate technology with healthcare to providing seamless access to medication and professional advice.</p>
                </div>

                <div className="grid md:grid-cols-3 gap-8">
                    {[
                        { title: 'Prescription Upload', desc: 'Securely upload your doctor’s prescription and get verified dosage.', icon: ShieldCheck },
                        { title: 'Fast Delivery', desc: 'Real-time tracking for all your orders across the country.', icon: Truck },
                        { title: 'Pharmacy Locator', desc: 'Find the nearest partner pharmacy for pickup or consultation.', icon: MapPin }
                    ].map((item, i) => (
                        <div key={i} className="group relative p-8 rounded-3xl backdrop-blur-xl bg-white/40 border border-white/50 shadow-[0_8px_32px_0_rgba(31,38,135,0.1)] hover:shadow-[0_20px_50px_-12px_rgba(77,166,255,0.4)] hover:border-blue-400/50 hover:-translate-y-2 transition-all duration-300 cursor-default overflow-hidden">
                            {/* Inner Glow Blob */}
                            <div className="absolute -right-10 -top-10 w-32 h-32 bg-blue-400/20 rounded-full blur-3xl group-hover:bg-blue-400/30 transition-all duration-500"></div>

                            <div className="relative z-10 w-14 h-14 rounded-2xl bg-white/50 border border-white/60 text-primary flex items-center justify-center mb-6 shadow-inner group-hover:scale-110 transition-transform duration-300">
                                <item.icon size={28} />
                            </div>
                            <h3 className="relative z-10 text-xl font-bold mb-3">{item.title}</h3>
                            <p className="relative z-10 text-gray-500 leading-relaxed">{item.desc}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Featured Products / Categories */}
            <section className="container mx-auto px-6">
                <div className="flex justify-between items-end mb-8">
                    <h2 className="text-3xl font-bold">Popular Categories</h2>
                    <Link to="/customer/browse" className="text-primary font-semibold hover:underline">View All &rarr;</Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
                    {[
                        { name: 'Pain Relief', count: '120+ Products', color: 'from-red-50 to-red-100/50 hover:border-red-300', iconColor: 'text-red-500' },
                        { name: 'Antibiotics', count: '80+ Products', color: 'from-blue-50 to-blue-100/50 hover:border-blue-300', iconColor: 'text-blue-500' },
                        { name: 'Vitamins', count: '200+ Products', color: 'from-orange-50 to-orange-100/50 hover:border-orange-300', iconColor: 'text-orange-500' },
                        { name: 'Skin Care', count: '150+ Products', color: 'from-purple-50 to-purple-100/50 hover:border-purple-300', iconColor: 'text-purple-500' }
                    ].map((cat, i) => (
                        <div key={i} className={`relative p-6 rounded-2xl backdrop-blur-md bg-white/30 border border-white/60 ${cat.color} shadow-[0_8px_32px_0_rgba(31,38,135,0.07)] hover:shadow-[0_8px_32px_0_rgba(31,38,135,0.2)] hover:-translate-y-2 transition-all duration-300 cursor-pointer overflow-hidden group`}>
                            {/* Liquid/Glass Shine Effect */}
                            <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

                            <h3 className="font-bold text-lg mb-1 relative z-10">{cat.name}</h3>
                            <p className="text-gray-500 text-sm relative z-10">{cat.count}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Testimonials */}
            <section className="container mx-auto px-6 py-16">
                <div className="glass-panel p-12 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-blue-100 rounded-full translate-x-1/2 -translate-y-1/2 opacity-50 blur-3xl"></div>

                    <div className="relative z-10 text-center max-w-3xl mx-auto">
                        <h2 className="text-3xl font-bold mb-12">Trusted by Thousands</h2>

                        <div className="grid md:grid-cols-2 gap-8 text-left">
                            <div className="bg-white/60 p-6 rounded-xl backdrop-blur-sm">
                                <div className="flex text-yellow-400 mb-4">
                                    {[1, 2, 3, 4, 5].map(j => <Star key={j} size={16} fill="currentColor" />)}
                                </div>
                                <p className="text-gray-700 italic mb-4">"OMAB saved me during a late-night emergency. The delivery was incredibly fast and the pharmacist was very helpful."</p>
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-gray-300"></div>
                                    <div>
                                        <p className="font-bold text-sm">Sarah Adebayo</p>
                                        <p className="text-xs text-gray-500">Lagos, Nigeria</p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white/60 p-6 rounded-xl backdrop-blur-sm">
                                <div className="flex text-yellow-400 mb-4">
                                    {[1, 2, 3, 4, 5].map(j => <Star key={j} size={16} fill="currentColor" />)}
                                </div>
                                <p className="text-gray-700 italic mb-4">"As a vendor, this platform has transformed my business. Stock management is easier and I have access to more customers."</p>
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-gray-300"></div>
                                    <div>
                                        <p className="font-bold text-sm">Pharm. Chinedu</p>
                                        <p className="text-xs text-gray-500">HealthPlus Pharmacy</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* FAQ / Info */}
            <section className="container mx-auto px-6 max-w-4xl">
                <h2 className="text-3xl font-bold mb-8 text-center">Frequently Asked Questions</h2>
                <div className="space-y-4">
                    {faqs.map((faq, i) => (
                        <div
                            key={i}
                            className="glass-card p-6 cursor-pointer hover:bg-white/80 transition-all"
                            onClick={() => toggleFaq(i)}
                        >
                            <div className="flex justify-between items-center">
                                <span className="font-semibold text-lg">{faq.q}</span>
                                <ChevronDown className={`text-gray-400 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                            </div>
                            {openFaq === i && (
                                <div className="mt-4 text-gray-600 animate-fadeIn">
                                    {faq.a}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </section>

            {/* Registration CTA */}
            <section className="container mx-auto px-4 sm:px-6">
                <div className="bg-gradient-to-r from-blue-600 to-cyan-500 rounded-3xl px-6 sm:px-10 md:px-16 py-12 sm:py-16 md:py-24 text-center text-white relative overflow-hidden">
                    <div className="relative z-10">
                        <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-4 sm:mb-6">Join Our Ecosystem</h2>
                        <p className="text-blue-100 text-base sm:text-lg mb-6 sm:mb-10 max-w-2xl mx-auto">
                            Whether you are a patient looking for care, a pharmacy looking to expand your reach, or a health writer sharing knowledge.
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6 max-w-4xl mx-auto">
                            <Link to="/register/customer" className="glass-card bg-white/10 border-white/20 p-6 hover:bg-white/20 text-white no-underline text-left group">
                                <h3 className="text-xl font-bold mb-2 group-hover:translate-x-1 transition-transform">For Buyers &rarr;</h3>
                                <p className="text-sm text-blue-100">Get access to extensive medication inventory.</p>
                            </Link>
                            <Link to="/register/pharmacy" className="glass-card bg-white/10 border-white/20 p-6 hover:bg-white/20 text-white no-underline text-left group">
                                <h3 className="text-xl font-bold mb-2 group-hover:translate-x-1 transition-transform">For Pharmacies &rarr;</h3>
                                <p className="text-sm text-blue-100">Manage sales, inventory and reach more customers.</p>
                            </Link>
                            <Link to="#" className="glass-card bg-white/10 border-white/20 p-6 hover:bg-white/20 text-white no-underline text-left group">
                                <h3 className="text-xl font-bold mb-2 group-hover:translate-x-1 transition-transform">For Writers &rarr;</h3>
                                <p className="text-sm text-blue-100">Contribute health articles and growing community.</p>
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* Floating Contact Button */}
            <Link to="/contact" className="fixed bottom-8 right-8 w-16 h-16 bg-primary text-white rounded-full flex items-center justify-center shadow-lg hover:bg-primary-dark transition-colors z-50 animate-bounce cursor-pointer">
                <MessageCircle size={32} />
            </Link>
        </div>
    );
};

export default Home;
