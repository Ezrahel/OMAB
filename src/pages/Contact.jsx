import { Phone, Mail, MapPin, Send } from 'lucide-react';

const Contact = () => {
    return (
        <div className="container mx-auto px-6 py-12">
            <div className="text-center mb-16">
                <h1 className="text-4xl font-bold mb-4">Get in Touch</h1>
                <p className="text-gray-600 text-lg">Have a question? We'd love to hear from you. Send us a message and we'll respond as soon as possible.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
                {/* Contact Info */}
                <div className="md:col-span-1 space-y-6">
                    <div className="glass-card p-6 flex items-start gap-4">
                        <div className="p-3 bg-blue-100 text-primary rounded-lg shrink-0">
                            <Phone size={24} />
                        </div>
                        <div>
                            <h3 className="font-bold text-lg mb-1">Call Us</h3>
                            <p className="text-gray-500 text-sm mb-2">Sun-Sat from 8am to 5pm.</p>
                            <a href="tel:+2348000000000" className="text-primary font-semibold">+234 (800) 000-0000</a>
                        </div>
                    </div>

                    <div className="glass-card p-6 flex items-start gap-4">
                        <div className="p-3 bg-blue-100 text-primary rounded-lg shrink-0">
                            <Mail size={24} />
                        </div>
                        <div>
                            <h3 className="font-bold text-lg mb-1">Email Us</h3>
                            <p className="text-gray-500 text-sm mb-2">For support and inquiries.</p>
                            <a href="mailto:support@omab.com" className="text-primary font-semibold">support@omab.com</a>
                        </div>
                    </div>

                    <div className="glass-card p-6 flex items-start gap-4">
                        <div className="p-3 bg-blue-100 text-primary rounded-lg shrink-0">
                            <MapPin size={24} />
                        </div>
                        <div>
                            <h3 className="font-bold text-lg mb-1">Visit Us</h3>
                            <p className="text-gray-500 text-sm mb-2">Corporate Headquarters</p>
                            <p className="font-medium text-gray-700">123 Health Avenue, <br />Victoria Island, Lagos</p>
                        </div>
                    </div>
                </div>

                {/* Form */}
                <div className="md:col-span-2 glass-panel p-8 md:p-12">
                    <h3 className="text-2xl font-bold mb-6">Send us a message</h3>
                    <form className="space-y-6">
                        <div className="grid md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-gray-700">First Name</label>
                                <input id="contact-first-name" name="first_name" type="text" className="input-glass bg-white/50" placeholder="Abimbola" />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-gray-700">Last Name</label>
                                <input id="contact-last-name" name="last_name" type="text" className="input-glass bg-white/50" placeholder="Tianah" />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">Email Address</label>
                            <input id="contact-email" name="email" type="email" className="input-glass bg-white/50" placeholder="tianah@mail.com" />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">Message</label>
                            <textarea id="contact-message" name="message" className="input-glass bg-white/50 min-h-[150px]" placeholder="How can we help you?"></textarea>
                        </div>

                        <button type="button" className="btn btn-primary w-full md:w-auto gap-2">
                            Send Message <Send size={18} />
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default Contact;
