// pages/ForgotPassword.jsx
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, ArrowLeft } from 'lucide-react';
import { useFormik } from 'formik';
import { forgotPasswordValidationSchema } from '../utils/authValidations';
import axios from '../lib/axios';
import toast from 'react-hot-toast';
import { AuthShell, AuthField, AuthSubmitButton } from '../components/auth/AuthKit';
import { authLinkClass } from '../components/auth/authStyles';

const ForgotPassword = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const formik = useFormik({
    initialValues: {
      email: ''
    },
    validationSchema: forgotPasswordValidationSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        const response = await axios.post('/users/forgot-password', values);

        if (response.data.success) {
          toast.success(response.data.message);
          // Navigate to OTP verification with email
          navigate('/verify-otp', {
            state: { email: values.email }
          });
        }
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to send OTP');
      } finally {
        setLoading(false);
      }
    }
  });

  return (
    <AuthShell
      title="Forgot your password?"
      description="Enter your email address and we'll send you an OTP to reset your password."
      footer={
        <div className="flex flex-col items-center gap-3">
          <Link to="/login" className={`${authLinkClass} inline-flex items-center gap-1.5`}>
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Login
          </Link>
          <p>
            Don't have an account?{' '}
            <Link to="/register" className={authLinkClass}>
              Sign up
            </Link>
          </p>
        </div>
      }
    >
      <form onSubmit={formik.handleSubmit} className="space-y-5">
        <AuthField
          id="forgot-email"
          name="email"
          type="email"
          label="Email address"
          icon={Mail}
          autoComplete="email"
          inputMode="email"
          value={formik.values.email}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          placeholder="you@example.com"
          error={formik.touched.email ? formik.errors.email : undefined}
        />

        <AuthSubmitButton
          loading={loading}
          disabled={loading || !formik.isValid}
          loadingText="Sending OTP..."
        >
          Send OTP
        </AuthSubmitButton>
      </form>
    </AuthShell>
  );
};

export default ForgotPassword;