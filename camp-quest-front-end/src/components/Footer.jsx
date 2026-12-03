import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, MapPin, Send } from 'lucide-react';
import { FaFacebookF, FaTiktok, FaWhatsapp } from 'react-icons/fa';
import { BrandLogo } from './ui';

export default function Footer() {
  return (
    <footer className="bg-night-forest border-t border-border text-warm-paper">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          {/* Company Info */}
          <div>
            <div className="mb-5">
              <BrandLogo to="/" presentation="footer" />
            </div>
            <p className="mb-6 text-sm leading-relaxed text-text-secondary">
              Your trusted partner for camping equipment rental and sales.
              Making outdoor adventures accessible to everyone.
            </p>
            <div className="flex items-center gap-3">
              <a
                href="https://www.facebook.com/share/1LNfqHW9M5/?mibextid=wwXIfr"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center w-10 h-10 bg-surface border border-border rounded-full text-text-secondary hover:bg-trail-lime hover:text-night-forest hover:border-trail-lime transition-colors"
                aria-label="Facebook"
              >
                <FaFacebookF size={16} aria-hidden="true" />
              </a>
              <a
                href="https://www.tiktok.com/@camp_quest2.0?_r=1&_t=ZS-933ttDUzD17"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center w-10 h-10 bg-surface border border-border rounded-full text-text-secondary hover:bg-trail-lime hover:text-night-forest hover:border-trail-lime transition-colors"
                aria-label="TikTok"
              >
                <FaTiktok size={16} aria-hidden="true" />
              </a>
              <a
                href="https://api.whatsapp.com/send?phone=%2B94741245709&fbclid=IwY2xjawPUSTVleHRuA2FlbQIxMABicmlkETFPSjZxbVpzT285azZVY0F2c3J0YwZhcHBfaWQQMjIyMDM5MTc4ODIwMDg5MgABHn5BiFqLHa82zWEbv3B0RFNiadiznTJ_XjCjbrzcItx3_qWhfpzThfhyTmZb_aem_FRyEmuSiRGvEL5nmX_mDpw"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center w-10 h-10 bg-surface border border-border rounded-full text-text-secondary hover:bg-trail-lime hover:text-night-forest hover:border-trail-lime transition-colors"
                aria-label="WhatsApp"
              >
                <FaWhatsapp size={16} aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="cq-heading-4 mb-5 text-trail-lime">Quick Links</h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link
                  to="/"
                  className="text-text-secondary hover:text-trail-lime transition-colors"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  to="/about"
                  className="text-text-secondary hover:text-trail-lime transition-colors"
                >
                  About Us
                </Link>
              </li>
              <li>
                <Link
                  to="/rent"
                  className="text-text-secondary hover:text-trail-lime transition-colors"
                >
                  Rental Equipment
                </Link>
              </li>
              <li>
                <Link
                  to="/shop"
                  className="text-text-secondary hover:text-trail-lime transition-colors"
                >
                  Shop
                </Link>
              </li>
              <li>
                <Link
                  to="/blog"
                  className="text-text-secondary hover:text-trail-lime transition-colors"
                >
                  Blog
                </Link>
              </li>
            </ul>
          </div>

          {/* Customer Service */}
          <div>
            <h3 className="cq-heading-4 mb-5 text-trail-lime">
              Customer Service
            </h3>
            <ul className="space-y-3 text-sm">
              <li>
                <Link
                  to="/support"
                  className="text-text-secondary hover:text-trail-lime transition-colors"
                >
                  FAQ &amp; Support
                </Link>
              </li>
              <li>
                <Link
                  to="/delivery-policy"
                  className="text-text-secondary hover:text-trail-lime transition-colors"
                >
                  Delivery Policy
                </Link>
              </li>
              <li>
                <Link
                  to="/refund-policy"
                  className="text-text-secondary hover:text-trail-lime transition-colors"
                >
                  Return Policy
                </Link>
              </li>
              <li>
                <Link
                  to="/rental-terms"
                  className="text-text-secondary hover:text-trail-lime transition-colors"
                >
                  Rental Terms
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy-policy"
                  className="text-text-secondary hover:text-trail-lime transition-colors"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  to="/terms-of-service"
                  className="text-text-secondary hover:text-trail-lime transition-colors"
                >
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          {/* Newsletter & Contact Info */}
          <div>
            <h3 className="cq-heading-4 mb-4 text-trail-lime">Stay Updated</h3>
            <p className="text-sm text-text-secondary mb-4">
              Subscribe to our newsletter for the latest gear and camping tips.
            </p>
            <div className="mb-6">
              <div className="flex">
                <input
                  type="email"
                  aria-label="Newsletter email address"
                  placeholder="Your email"
                  className="px-3.5 py-2.5 min-h-11 bg-surface border border-border text-sm text-warm-paper placeholder:text-text-muted rounded-l-lg w-full focus:outline-none focus:ring-2 focus:ring-focus-ring focus:border-trail-lime"
                />
                <button
                  type="button"
                  aria-label="Subscribe to newsletter"
                  className="min-h-11 bg-trail-lime text-night-forest px-4 py-2.5 rounded-r-lg hover:bg-brand-600 transition-colors cursor-pointer shrink-0"
                >
                  <Send size={18} aria-hidden="true" />
                </button>
              </div>
            </div>

            <h3 className="cq-heading-4 mb-4 text-trail-lime">Contact Us</h3>
            <ul className="space-y-3 text-sm">
              <li className="flex items-center text-text-secondary">
                <MapPin
                  size={16}
                  className="mr-3 text-trail-lime shrink-0"
                  aria-hidden="true"
                />
                <span>Katupilagolla, Dodangaslanda</span>
              </li>
              <li className="flex items-start text-text-secondary">
                <Phone
                  size={16}
                  className="mr-3 mt-1 text-trail-lime shrink-0"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-0.5">
                  <a
                    href="tel:0741245709"
                    className="hover:text-trail-lime transition-colors"
                  >
                    074 1245 709
                  </a>
                  <a
                    href="tel:0726558586"
                    className="hover:text-trail-lime transition-colors"
                  >
                    072 6558 586
                  </a>
                </div>
              </li>
              <li className="flex items-center text-text-secondary">
                <Mail
                  size={16}
                  className="mr-3 text-trail-lime shrink-0"
                  aria-hidden="true"
                />
                <a
                  href="mailto:campquest512@gmail.com"
                  className="hover:text-trail-lime transition-colors break-all"
                >
                  campquest512@gmail.com
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-border mt-12 pt-8 text-center text-xs sm:text-sm text-text-muted">
          <p>&copy; {new Date().getFullYear()} CampQuest. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
