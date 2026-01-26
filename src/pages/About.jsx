import { ShieldCheck, Target, Users } from 'lucide-react';

const About = () => {
    return (
        <div className="space-y-20 pb-12">
            {/* Hero */}
            <section className="container mx-auto px-6 pt-12 text-center">
                <h1 className="text-4xl md:text-6xl font-bold mb-6 text-gray-900">Validating <span className="text-primary">Trust</span> in Healthcare</h1>
                <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                    OMAB Pharmaceuticals is redefining how Nigerians access medication. We are building the most reliable digital infrastructure for pharmaceutical care.
                </p>
            </section>

            {/* Stats/Mission */}
            <section className="container mx-auto px-6">
                <div className="glass-panel p-10 grid md:grid-cols-3 gap-12 text-center md:text-left">
                    <div>
                        <div className="flex items-center justify-center md:justify-start gap-4 mb-4">
                            <div className="p-3 bg-blue-100 rounded-lg text-primary">
                                <ShieldCheck size={28} />
                            </div>
                            <h3 className="text-xl font-bold">Our Mission</h3>
                        </div>
                        <p className="text-gray-600">To provide safe, affordable, and accessible pharmaceutical products and services to every household in Nigeria.</p>
                    </div>

                    <div>
                        <div className="flex items-center justify-center md:justify-start gap-4 mb-4">
                            <div className="p-3 bg-purple-100 rounded-lg text-purple-600">
                                <Target size={28} />
                            </div>
                            <h3 className="text-xl font-bold">Our Vision</h3>
                        </div>
                        <p className="text-gray-600">To be the leading tech-driven pharmacy network in Africa, ensuring no patient suffers due to drug scarcity or fake medicines.</p>
                    </div>

                    <div>
                        <div className="flex items-center justify-center md:justify-start gap-4 mb-4">
                            <div className="p-3 bg-orange-100 rounded-lg text-orange-600">
                                <Users size={28} />
                            </div>
                            <h3 className="text-xl font-bold">Our Community</h3>
                        </div>
                        <p className="text-gray-600">Connecting over 5,000 retail pharmacies and 1 million patients on a single, unified verified platform.</p>
                    </div>
                </div>
            </section>

            {/* Image / Story Generic Section */}
            <section className="container mx-auto px-6 grid md:grid-cols-2 gap-12 items-center">
                <div className="glass-card h-[280px] sm:h-[350px] md:h-[400px] w-full flex items-center justify-center bg-blue-50">
                    <span className="text-blue-200 text-6xl font-black">IMAGE</span>
                </div>
                <div>
                    <h2 className="text-3xl font-bold mb-6">Our Journey</h2>
                    <div className="space-y-4 text-gray-600 leading-relaxed">
                        <p>
                            Founded in 2024, OMAB started with a simple observation: obtaining genuine medication in Lagos was harder than it should be. Traffic, stockouts, and the risk of counterfeit drugs made healthcare a stressful experience.
                        </p>
                        <p>
                            We set out to change that by aggregating verified pharmacies into a single digital marketplace. Today, we handle logistics, payments, and verification, allowing pharmacists to focus on care and patients to focus on recovery.
                        </p>
                        <p>
                            Our team consists of experienced pharmacists, software engineers, and logistics experts working around the clock to ensure your health is never compromised.
                        </p>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default About;
