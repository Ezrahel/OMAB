import { Link } from 'react-router-dom'; // Ensure Link is imported
import { Facebook, Twitter, Instagram, Linkedin, Mail, Phone, MapPin, ArrowRight } from 'lucide-react';

const Footer = () => {
    const currentYear = new Date().getFullYear();

    return (
        <footer className="relative bg-white/30 backdrop-blur-md border-t border-white/50 pt-12 pb-8 mt-20 overflow-hidden">
            {/* Decorative Background Elements */}
            <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-100 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob"></div>
            <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-cyan-100 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-2000"></div>

            <div className="container mx-auto px-6 relative z-10">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
                    {/* Brand Column */}
                    <div className="space-y-6">
                        <div className="flex items-center gap-2">
                            <img src="/omab_logo.jpg" alt="OMAB Pharma" className="w-10 h-10 object-contain rounded-lg" />
                            <span className="text-xl font-bold tracking-tight text-gray-900">OMAB Pharma</span>
                        </div>
                        <p className="text-gray-600 leading-relaxed">
                            Revolutionizing healthcare access in Nigeria. Trusted by millions for genuine medications and expert advice.
                        </p>
                        <div className="flex gap-4">
                            {[Facebook, Twitter, Instagram, Linkedin].map((Icon, i) => (
                                <a key={i} href="#" className="w-10 h-10 rounded-full bg-white/50 flex items-center justify-center text-gray-600 hover:bg-primary hover:text-white transition-all shadow-sm hover:shadow-lg hover:-translate-y-1">
                                    <Icon size={18} />
                                </a>
                            ))}
                        </div>
                    </div>

                    {/* Quick Links */}
                    <div>
                        <h4 className="font-bold text-gray-900 mb-6">Company</h4>
                        <ul className="space-y-4">
                            {[
                                { name: 'About Us', path: '/about' },
                                { name: 'Services', path: '/services' },
                                { name: 'Careers', path: '#' },
                                { name: 'Blog', path: '#' },
                                { name: 'Press', path: '#' }
                            ].map((item) => (
                                <li key={item.name}>
                                    <Link to={item.path} className="text-gray-600 hover:text-primary transition-colors inline-block hover:translate-x-1 duration-200">
                                        {item.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Services Links */}
                    <div>
                        <h4 className="font-bold text-gray-900 mb-6">Support</h4>
                        <ul className="space-y-4">
                            {[
                                { name: 'Help Center', path: '#' },
                                { name: 'Terms of Service', path: '#' },
                                { name: 'Privacy Policy', path: '#' },
                                { name: 'Return Policy', path: '#' },
                                { name: 'Contact Us', path: '/contact' }
                            ].map((item) => (
                                <li key={item.name}>
                                    <Link to={item.path} className="text-gray-600 hover:text-primary transition-colors inline-block hover:translate-x-1 duration-200">
                                        {item.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Newsletter */}
                    <div>
                        <h4 className="font-bold text-gray-900 mb-6">Stay Updated</h4>
                        <p className="text-gray-600 mb-4">Subscribe to our newsletter for health tips and exclusive offers.</p>
                        <form className="flex flex-col gap-3">
                            <input
                                type="email"
                                placeholder="Enter your email"
                                className="input-glass bg-white/60 focus:bg-white"
                            />
                            <button type="button" className="btn btn-primary w-full justify-center">
                                Subscribe
                            </button>
                        </form>
                    </div>
                </div>

                {/* Bottom Bar */}
                <div className="border-t border-gray-200 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
                    <p className="text-gray-500 text-sm">
                        &copy; {currentYear} OMAB Pharmaceuticals. All rights reserved.
                    </p>
                    <div className="flex gap-6 text-sm text-gray-500">
                        <Link to="#" className="hover:text-primary">Privacy</Link>
                        <Link to="#" className="hover:text-primary">Terms</Link>
                        <Link to="#" className="hover:text-primary">Sitemap</Link>
                    </div>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
