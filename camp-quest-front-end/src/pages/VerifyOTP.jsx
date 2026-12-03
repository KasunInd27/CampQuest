// pages/VerifyOTP.jsx
import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { useFormik } from 'formik';
import { verifyOTPValidationSchema } from '../utils/authValidations';
import axios from '../lib/axios';
import toast from 'react-hot-toast';
import { AuthShell, AuthFieldError, AuthSubmitButton } from '../components/auth/AuthKit';
import { authLinkClass } from '../components/auth/authStyles';

const VerifyOTP = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState(600); // 10 minutes in seconds
  const [canResend, setCanResend] = useState(false);
  const otpRefs = useRef([]);

  const email = location.state?.email;

  useEffect(() => {
    if (!email) {
      navigate('/forgot-password');
      return;
    }

    // Timer countdown
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setCanResend(true);
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [email, navigate]);

  const formik = useFormik({
    initialValues: {
      otp: ''
    },
    validationSchema: verifyOTPValidationSchema,
    onSubmit: async (values) => {
      setLoading(true);
      try {
        const response = await axios.post('/users/verify-otp', {
          email,
          otp: values.otp
        });

        if (response.data.success) {
          toast.success(response.data.message);
          // The OTP is single-use; the server returns a short-lived reset token instead.
          navigate('/reset-password', {
            state: { email, resetToken: response.data.resetToken }
          });
        }
      } catch (error) {
        toast.error(error.response?.data?.message || 'Invalid OTP');
      } finally {
        setLoading(false);
      }
    }
  });

  const handleOTPChange = (index, value) => {
    if (value.length > 1) return;

    const newOTP = formik.values.otp.split('');
    newOTP[index] = value;
    const otpString = newOTP.join('');

    formik.setFieldValue('otp', otpString);

    // Auto-focus next input
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !formik.values.otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleResendOTP = async () => {
    setResendLoading(true);
    try {
      const response = await axios.post('/users/forgot-password', { email });

      if (response.data.success) {
        toast.success('OTP resent successfully');
        setTimeLeft(600); // Reset timer
        setCanResend(false);
        formik.setFieldValue('otp', ''); // Clear OTP field
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to resend OTP');
    } finally {
      setResendLoading(false);
    }
  };

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const otpArray = formik.values.otp.padEnd(6, ' ').split('');

  const otpInvalid = Boolean(formik.touched.otp && formik.errors.otp);

  return (
    <AuthShell
      title="Verify OTP"
      description={
        <>
          <p>We've sent a 6-digit OTP to</p>
          <p className="mt-0.5 font-semibold text-night-forest break-all">{email}</p>
        </>
      }
      footer={
        <Link to="/forgot-password" className={`${authLinkClass} inline-flex items-center gap-1.5`}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Change Email
        </Link>
      }
    >
      <form onSubmit={formik.handleSubmit} className="space-y-5">
        <div
          role="group"
          aria-labelledby="otp-label"
          aria-describedby={otpInvalid ? 'otp-error' : undefined}
        >
          <p id="otp-label" className="mb-3 text-center text-sm font-medium text-forest-700">
            Enter 6-digit OTP
          </p>
          <div className="mx-auto grid max-w-xs grid-cols-6 gap-2 sm:gap-2.5">
            {otpArray.map((digit, index) => (
              <input
                key={index}
                ref={(el) => (otpRefs.current[index] = el)}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                maxLength="1"
                aria-label={`Digit ${index + 1} of 6`}
                aria-invalid={otpInvalid || undefined}
                value={digit.trim()}
                onChange={(e) => handleOTPChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                className={`h-12 sm:h-14 w-full min-w-0 rounded-lg border bg-white text-center text-xl font-semibold tabular-nums text-night-forest caret-moss transition-[border-color,box-shadow] duration-150 motion-reduce:transition-none focus:outline-none focus:ring-4 ${
                  otpInvalid
                    ? 'border-red-600 focus:border-red-600 focus:ring-red-500/15'
                    : 'border-paper-field-border hover:border-forest-600 focus:border-moss focus:ring-trail-lime/30'
                }`}
              />
            ))}
          </div>
          {otpInvalid && (
            <AuthFieldError id="otp-error" spacing="mt-2 justify-center">
              {formik.errors.otp}
            </AuthFieldError>
          )}
        </div>

        <p className="text-center text-sm" aria-live="polite">
          {!canResend ? (
            <span className="text-paper-muted">
              OTP expires in{' '}
              <span className="font-semibold tabular-nums text-moss">{formatTime(timeLeft)}</span>
            </span>
          ) : (
            <span className="font-medium text-red-700">OTP has expired</span>
          )}
        </p>

        <AuthSubmitButton
          loading={loading}
          disabled={loading || !formik.isValid || formik.values.otp.length !== 6}
          loadingText="Verifying..."
        >
          Verify OTP
        </AuthSubmitButton>
      </form>

      <div className="mt-5 text-center text-sm">
        {canResend ? (
          <button
            type="button"
            onClick={handleResendOTP}
            disabled={resendLoading}
            className={`${authLinkClass} inline-flex items-center gap-1.5 min-h-11 px-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60`}
          >
            {resendLoading ? (
              <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
            )}
            Resend OTP
          </button>
        ) : (
          <p className="text-paper-muted">
            Didn't receive the OTP? You can resend in{' '}
            <span className="tabular-nums">{formatTime(timeLeft)}</span>
          </p>
        )}
      </div>
    </AuthShell>
  );
};

export default VerifyOTP;