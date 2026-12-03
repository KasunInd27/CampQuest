import { useState } from 'react';
import { Link } from 'react-router-dom';
import { User, Mail, Lock, ArrowRight, CheckCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  AuthShell,
  AuthField,
  AuthFieldError,
  AuthCheckbox,
  AuthAlert,
  AuthSubmitButton,
  PasswordToggle,
} from '../components/auth/AuthKit';
import { authLinkClass } from '../components/auth/authStyles';
import * as Yup from 'yup';

const Register = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [focusedInput, setFocusedInput] = useState('');
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const { register } = useAuth();

  // Yup validation schema
  const validationSchema = Yup.object().shape({
    name: Yup.string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(50, 'Name must not exceed 50 characters')
      .matches(/^[a-zA-Z\s]+$/, 'Name can only contain letters and spaces')
      .required('Name is required'),
    email: Yup.string()
      .trim()
      .email('Please enter a valid email address')
      .max(100, 'Email must not exceed 100 characters')
      .required('Email is required'),
    password: Yup.string()
      .min(8, 'Password must be at least 8 characters')
      .max(50, 'Password must not exceed 50 characters')
      .matches(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
        'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
      )
      .required('Password is required'),
    confirmPassword: Yup.string()
      .oneOf([Yup.ref('password'), null], 'Passwords must match')
      .required('Please confirm your password'),
    terms: Yup.boolean()
      .oneOf([true], 'You must accept the terms and conditions')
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

    // Validate field if it has been touched
    if (touched[name]) {
      await validateField(name, value);
    }

    // Also validate confirmPassword when password changes
    if (name === 'password' && touched.confirmPassword && formData.confirmPassword) {
      try {
        await validationSchema.validateAt('confirmPassword', {
          password: value,
          confirmPassword: formData.confirmPassword
        });
        setErrors(prev => {
          const newErrors = { ...prev };
          delete newErrors.confirmPassword;
          return newErrors;
        });
      } catch (error) {
        setErrors(prev => ({
          ...prev,
          confirmPassword: error.message
        }));
      }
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

    // Mark all fields as touched
    setTouched({
      name: true,
      email: true,
      password: true,
      confirmPassword: true,
      terms: true
    });

    try {
      // Validate entire form
      const validationData = {
        ...formData,
        terms: agreedToTerms
      };

      await validationSchema.validate(validationData, { abortEarly: false });

      // Clear errors if validation passes
      setErrors({});

      // Proceed with registration
      setLoading(true);
      await register(formData.name, formData.email, formData.password);
    } catch (error) {
      if (error.inner) {
        // Yup validation errors
        const newErrors = {};
        error.inner.forEach(err => {
          newErrors[err.path] = err.message;
        });
        setErrors(newErrors);
      } else {
        // Registration error
        console.error('Registration error:', error);
        setErrors({ submit: error.message || 'Registration failed. Please try again.' });
      }
    } finally {
      setLoading(false);
    }
  };

  const passwordStrength = () => {
    if (!formData.password) return 0;
    let strength = 0;

    // Length check
    if (formData.password.length >= 8) strength++;
    if (formData.password.length >= 12) strength++;

    // Character variety checks
    if (formData.password.match(/[a-z]/) && formData.password.match(/[A-Z]/)) strength++;
    if (formData.password.match(/[0-9]/)) strength++;
    if (formData.password.match(/[^a-zA-Z0-9]/)) strength++;

    return Math.min(strength, 4);
  };

  const getPasswordStrengthText = () => {
    const strength = passwordStrength();
    switch (strength) {
      case 0: return 'Very weak';
      case 1: return 'Weak';
      case 2: return 'Fair';
      case 3: return 'Good';
      case 4: return 'Strong';
      default: return '';
    }
  };

  const getPasswordStrengthColor = () => {
    const strength = passwordStrength();
    if (strength <= 1) return 'bg-red-600';
    if (strength === 2) return 'bg-amber-500';
    return 'bg-moss';
  };

  const fieldError = (name) => (touched[name] ? errors[name] : undefined);
  const strength = passwordStrength();
  const requirements = [
    { met: formData.password.length >= 8, label: 'At least 8 characters' },
    { met: /[A-Z]/.test(formData.password), label: 'One uppercase letter' },
    { met: /[a-z]/.test(formData.password), label: 'One lowercase letter' },
    { met: /\d/.test(formData.password), label: 'One number' },
    { met: /[@$!%*?&]/.test(formData.password), label: 'One special character (@$!%*?&)' },
  ];

  return (
    <AuthShell
      title="Join CampQuest"
      description="Create your account and start your outdoor adventure"
      footer={
        <p>
          Already have an account?{' '}
          <Link to="/login" className={authLinkClass}>
            Sign in
          </Link>
        </p>
      }
    >
      {errors.submit && <AuthAlert title={errors.submit} />}

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField
          id="name"
          name="name"
          type="text"
          label="Full name"
          icon={User}
          autoComplete="name"
          value={formData.name}
          onChange={handleChange}
          onFocus={() => setFocusedInput('name')}
          onBlur={handleBlur}
          placeholder="Enter your full name"
          error={fieldError('name')}
        />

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
          error={fieldError('email')}
        />

        <AuthField
          id="password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          label="Password"
          icon={Lock}
          autoComplete="new-password"
          value={formData.password}
          onChange={handleChange}
          onFocus={() => setFocusedInput('password')}
          onBlur={handleBlur}
          placeholder="Create a strong password"
          error={fieldError('password')}
          trailing={
            <PasswordToggle
              visible={showPassword}
              onToggle={() => setShowPassword(!showPassword)}
              controls="password"
            />
          }
        >
          {formData.password && (
            <div className="mt-2.5" aria-live="polite">
              <div className="flex gap-1" aria-hidden="true">
                {[...Array(4)].map((_, i) => (
                  <div
                    key={i}
                    className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                      i < strength ? getPasswordStrengthColor() : 'bg-mist-300'
                    }`}
                  />
                ))}
              </div>
              <p
                className={`mt-1.5 text-xs font-medium ${
                  strength <= 1 ? 'text-red-700' : strength === 2 ? 'text-amber-700' : 'text-green-700'
                }`}
              >
                Password strength: {getPasswordStrengthText()}
              </p>
            </div>
          )}

          {focusedInput === 'password' && !errors.password && (
            <div className="mt-2.5 rounded-lg border border-mist-300 bg-white px-3.5 py-3">
              <p className="mb-1.5 text-xs font-semibold text-forest-700">Password requirements</p>
              <ul className="grid gap-1 text-xs">
                {requirements.map((req) => (
                  <li
                    key={req.label}
                    className={`flex items-center gap-1.5 ${req.met ? 'text-green-700' : 'text-paper-muted'}`}
                  >
                    <CheckCircle
                      className={`w-3.5 h-3.5 shrink-0 ${req.met ? 'text-green-700' : 'text-mist-300'}`}
                      aria-hidden="true"
                    />
                    <span>
                      {req.label}
                      <span className="sr-only">{req.met ? ' (met)' : ' (not met)'}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </AuthField>

        <AuthField
          id="confirmPassword"
          name="confirmPassword"
          type={showConfirmPassword ? 'text' : 'password'}
          label="Confirm password"
          icon={Lock}
          autoComplete="new-password"
          value={formData.confirmPassword}
          onChange={handleChange}
          onFocus={() => setFocusedInput('confirmPassword')}
          onBlur={handleBlur}
          placeholder="Re-enter your password"
          error={fieldError('confirmPassword')}
          trailing={
            <PasswordToggle
              visible={showConfirmPassword}
              onToggle={() => setShowConfirmPassword(!showConfirmPassword)}
              controls="confirmPassword"
            />
          }
        >
          {formData.confirmPassword && !errors.confirmPassword && formData.password === formData.confirmPassword && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-green-700">
              <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
              Passwords match
            </p>
          )}
        </AuthField>

        <div>
          <AuthCheckbox
            id="terms"
            checked={agreedToTerms}
            invalid={Boolean(errors.terms && touched.terms)}
            describedBy={errors.terms && touched.terms ? 'terms-error' : undefined}
            onChange={(e) => {
              setAgreedToTerms(e.target.checked);
              if (e.target.checked && errors.terms) {
                setErrors(prev => {
                  const newErrors = { ...prev };
                  delete newErrors.terms;
                  return newErrors;
                });
              }
            }}
          >
            I agree to the{' '}
            <Link to="/terms-of-service" target="_blank" rel="noopener noreferrer" className={authLinkClass}>
              Terms and Conditions
            </Link>{' '}
            and{' '}
            <Link to="/privacy-policy" target="_blank" rel="noopener noreferrer" className={authLinkClass}>
              Privacy Policy
            </Link>
          </AuthCheckbox>
          {errors.terms && touched.terms && (
            <AuthFieldError id="terms-error" spacing="-mt-1 ml-7">
              {errors.terms}
            </AuthFieldError>
          )}
        </div>

        <AuthSubmitButton
          loading={loading}
          disabled={loading}
          loadingText="Creating your account..."
          rightIcon={<ArrowRight className="w-4 h-4" />}
        >
          Join CampQuest Community
        </AuthSubmitButton>
      </form>
    </AuthShell>
  );
};

export default Register;