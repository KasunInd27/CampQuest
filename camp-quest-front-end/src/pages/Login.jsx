import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Lock, ArrowRight, CheckCircle, ShieldCheck, Tent } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  AuthShell,
  AuthField,
  AuthCheckbox,
  AuthAlert,
  AuthDivider,
  AuthSubmitButton,
  PasswordToggle,
} from '../components/auth/AuthKit';
import { authLinkClass } from '../components/auth/authStyles';
import * as Yup from 'yup';

import { GoogleLogin } from '@react-oauth/google';
import toast from 'react-hot-toast';

const Login = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [focusedInput, setFocusedInput] = useState('');
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [rememberMe, setRememberMe] = useState(false);

  // ✅ Use both login + googleLogin from AuthContext
  const { login, googleLogin } = useAuth();

  // Yup validation schema
  const validationSchema = Yup.object().shape({
    email: Yup.string()
      .trim()
      .email('Please enter a valid email address')
      .max(100, 'Email must not exceed 100 characters')
      .required('Email is required'),
    password: Yup.string()
      .min(6, 'Password must be at least 6 characters')
      .max(50, 'Password must not exceed 50 characters')
      .required('Password is required')
  });

  const validateField = async (fieldName, value) => {
    try {
      await validationSchema.validateAt(fieldName, { ...formData, [fieldName]: value });
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[fieldName];
        return newErrors;
      });
    } catch (error) {
      setErrors(prev => ({
        ...prev,
        [fieldName]: error.message
      }));
    }
  };

  const handleChange = async (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Clear general error when user starts typing
    if (errors.general) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.general;
        return newErrors;
      });
    }

    // Validate field if it has been touched
    if (touched[name]) {
      await validateField(name, value);
    }
  };

  const handleBlur = async (e) => {
    const { name, value } = e.target;
    setTouched(prev => ({
      ...prev,
      [name]: true
    }));
    setFocusedInput('');
    await validateField(name, value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setTouched({
      email: true,
      password: true
    });

    try {
      await validationSchema.validate(formData, { abortEarly: false });
      setErrors({});
      setLoading(true);

      // ✅ AuthContext handles toast + navigation
      await login(formData.email, formData.password, rememberMe);
    } catch (error) {
      if (error.inner) {
        const newErrors = {};
        error.inner.forEach(err => {
          newErrors[err.path] = err.message;
        });
        setErrors(newErrors);
      } else {
        console.error('Login error:', error);
        setErrors({
          general: error.response?.data?.message || 'Invalid email or password. Please try again.'
        });
      }
    } finally {
      setLoading(false);
    }
  };

  // ✅ Google login handler uses AuthContext (NO axios here)
  const handleGoogleSuccess = async (credentialResponse) => {
    try {
      setGoogleLoading(true);
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.general;
        return newErrors;
      });

      const googleIdToken = credentialResponse?.credential;
      if (!googleIdToken) {
        toast.error('Google login failed: missing token');
        return;
      }

      // ✅ AuthContext handles toast + navigation + token storage
      await googleLogin(googleIdToken);
    } catch (error) {
      const msg = error.response?.data?.message || 'Google login failed';
      setErrors({ general: msg });
    } finally {
      setGoogleLoading(false);
    }
  };

  const emailError = touched.email ? errors.email : undefined;
  const passwordError = touched.password ? errors.password : undefined;

  return (
    <AuthShell
      title="Welcome back, Camper!"
      description="Sign in to access your camping gear dashboard"
      footer={
        <p>
          New to CampQuest?{' '}
          <Link to="/register" className={authLinkClass}>
            Join our community
          </Link>
        </p>
      }
      below={
        <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-text-muted">
          <li className="flex items-center gap-1.5">
            <Tent className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Trusted by 5K+ Campers</span>
          </li>
          <li className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Secure &amp; Reliable</span>
          </li>
        </ul>
      }
    >
      {errors.general && (
        <AuthAlert title={errors.general}>
          Please check your credentials and try again.
        </AuthAlert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField
          id="email"
          name="email"
          type="email"
          label="Email address"
          icon={Mail}
          autoComplete="email"
          inputMode="email"
          value={formData.email}
          onChange={handleChange}
          onFocus={() => setFocusedInput('email')}
          onBlur={handleBlur}
          placeholder="you@example.com"
          error={emailError}
        >
          {focusedInput === 'email' && !errors.email && formData.email && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-green-700">
              <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
              Email format looks good
            </p>
          )}
        </AuthField>

        <AuthField
          id="password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          label="Password"
          icon={Lock}
          autoComplete="current-password"
          value={formData.password}
          onChange={handleChange}
          onFocus={() => setFocusedInput('password')}
          onBlur={handleBlur}
          placeholder="Enter your password"
          error={passwordError}
          trailing={
            <PasswordToggle
              visible={showPassword}
              onToggle={() => setShowPassword(!showPassword)}
              controls="password"
            />
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <AuthCheckbox
            id="remember-me"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          >
            Remember me for 30 days
          </AuthCheckbox>
          <Link to="/forgot-password" className={`${authLinkClass} text-sm py-2.5`}>
            Forgot password?
          </Link>
        </div>

        <AuthSubmitButton
          loading={loading}
          disabled={loading || googleLoading}
          loadingText="Signing you in..."
          rightIcon={<ArrowRight className="w-4 h-4" />}
        >
          Access Your Dashboard
        </AuthSubmitButton>
      </form>

      <AuthDivider>Or continue with</AuthDivider>

      <div className="cq-google-signin flex justify-center min-h-10" aria-busy={googleLoading || undefined}>
        <GoogleLogin
          onSuccess={handleGoogleSuccess}
          onError={() => {
            toast.error('Google login failed');
            setErrors({ general: 'Google login failed. Please try again.' });
          }}
          size="large"
          shape="rectangular"
        />
      </div>
    </AuthShell>
  );
};

export default Login;
