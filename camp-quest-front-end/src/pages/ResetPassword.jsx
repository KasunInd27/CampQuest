// pages/ResetPassword.jsx
import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Lock, ArrowLeft, CheckCircle } from 'lucide-react';
import { useFormik } from 'formik';
import { resetPasswordValidationSchema } from '../utils/authValidations';
import axios from '../lib/axios';
import toast from 'react-hot-toast';
import { AuthShell, AuthField, AuthSubmitButton, PasswordToggle } from '../components/auth/AuthKit';
import { authLinkClass } from '../components/auth/authStyles';

const ResetPassword = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const email = location.state?.email;
  const resetToken = location.state?.resetToken;

  useEffect(() => {
    if (!email || !resetToken) {
      navigate('/forgot-password');
    }
  }, [email, resetToken, navigate]);

  const formik = useFormik({
    initialValues: {
      newPassword: '',
      confirmPassword: ''
    },
    validationSchema: resetPasswordValidationSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        const response = await axios.post('/users/reset-password', {
          email,
          resetToken,
          newPassword: values.newPassword
        });

        if (response.data.success) {
          toast.success(response.data.message);
          navigate('/login', {
            state: {
              message: 'Password reset successful! Please log in with your new password.'
            }
          });
        }
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to reset password');
      } finally {
        setLoading(false);
      }
    }
  });

  const getPasswordStrength = (password) => {
    let strength = 0;
    if (password.length >= 6) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/\d/.test(password)) strength++;
    if (/[^a-zA-Z\d]/.test(password)) strength++;
    return strength;
  };

  const getStrengthColor = (strength) => {
    if (strength < 2) return 'bg-red-600';
    if (strength < 3) return 'bg-amber-500';
    if (strength < 4) return 'bg-brand-600';
    return 'bg-moss';
  };

  const getStrengthText = (strength) => {
    if (strength < 2) return 'Weak';
    if (strength < 3) return 'Fair';
    if (strength < 4) return 'Good';
    return 'Strong';
  };

  const passwordStrength = getPasswordStrength(formik.values.newPassword);

  const requirements = [
    { met: formik.values.newPassword.length >= 6, label: 'At least 6 characters' },
    { met: /[a-z]/.test(formik.values.newPassword), label: 'One lowercase letter' },
    { met: /[A-Z]/.test(formik.values.newPassword), label: 'One uppercase letter' },
    { met: /\d/.test(formik.values.newPassword), label: 'One number' },
  ];
  const passwordsMatch =
    formik.values.confirmPassword &&
    formik.values.newPassword &&
    formik.values.newPassword === formik.values.confirmPassword;

  return (
    <AuthShell
      title="Reset your password"
      description="Create a new strong password for your account"
      footer={
        <Link to="/login" className={`${authLinkClass} inline-flex items-center gap-1.5`}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Login
        </Link>
      }
    >
      <form onSubmit={formik.handleSubmit} className="space-y-4">
        <AuthField
          id="reset-new-password"
          name="newPassword"
          type={showPassword ? 'text' : 'password'}
          label="New password"
          icon={Lock}
          autoComplete="new-password"
          value={formik.values.newPassword}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          placeholder="Enter new password"
          error={formik.touched.newPassword ? formik.errors.newPassword : undefined}
          trailing={
            <PasswordToggle
              visible={showPassword}
              onToggle={() => setShowPassword(!showPassword)}
              controls="reset-new-password"
            />
          }
        >
          {formik.values.newPassword && (
            <div className="mt-2.5 flex items-center gap-3" aria-live="polite">
              <div className="h-1.5 flex-1 rounded-full bg-mist-300" aria-hidden="true">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${getStrengthColor(passwordStrength)}`}
                  style={{ width: `${(passwordStrength / 5) * 100}%` }}
                />
              </div>
              <span className="text-xs font-medium text-paper-muted">
                <span className="sr-only">Password strength: </span>
                {getStrengthText(passwordStrength)}
              </span>
            </div>
          )}
        </AuthField>

        <AuthField
          id="reset-confirm-password"
          name="confirmPassword"
          type={showConfirmPassword ? 'text' : 'password'}
          label="Confirm new password"
          icon={Lock}
          autoComplete="new-password"
          value={formik.values.confirmPassword}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          placeholder="Re-enter new password"
          error={formik.touched.confirmPassword ? formik.errors.confirmPassword : undefined}
          trailing={
            <PasswordToggle
              visible={showConfirmPassword}
              onToggle={() => setShowConfirmPassword(!showConfirmPassword)}
              controls="reset-confirm-password"
            />
          }
        >
          {/* Live hint; hidden while the validation error says the same thing */}
          {formik.values.confirmPassword &&
            formik.values.newPassword &&
            !(formik.touched.confirmPassword && formik.errors.confirmPassword) && (
            <p
              className={`mt-1.5 flex items-center gap-1.5 text-[13px] ${
                passwordsMatch ? 'text-green-700' : 'text-red-700'
              }`}
            >
              {passwordsMatch && <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />}
              {passwordsMatch ? 'Passwords match' : 'Passwords do not match'}
            </p>
          )}
        </AuthField>

        <div className="rounded-lg border border-mist-300 bg-white px-3.5 py-3">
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

        <AuthSubmitButton
          loading={loading}
          disabled={loading || !formik.isValid}
          loadingText="Resetting password..."
        >
          Reset Password
        </AuthSubmitButton>
      </form>
    </AuthShell>
  );
};

export default ResetPassword;