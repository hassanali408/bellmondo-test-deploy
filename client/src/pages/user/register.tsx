import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle, CheckCircle, Clock, UserCheck } from 'lucide-react';

const registrationSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  name: z.string().min(1, 'Display name is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().min(10, 'Valid phone number is required').regex(/^\+?[\d\s\-\(\)]+$/, 'Invalid phone format')
});

type RegistrationForm = z.infer<typeof registrationSchema>;

type RegistrationStep = 'form' | 'otp' | 'success' | 'existing-account' | 'registration-in-progress';

export default function UserRegistration() {
  const [currentStep, setCurrentStep] = useState<RegistrationStep>('form');
  const [otpCode, setOtpCode] = useState('');
  const [registrationData, setRegistrationData] = useState<any>(null);
  const [userDetails, setUserDetails] = useState<any>(null);
  const [responseData, setResponseData] = useState<any>(null);
  const { toast } = useToast();

  const form = useForm<RegistrationForm>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      name: '',
      email: '',
      phone: ''
    }
  });

  // Registration submission mutation
  const registerMutation = useMutation({
    mutationFn: async (data: RegistrationForm) => {
      const response = await apiRequest('POST', '/api/register', data);
      return await response.json();
    },
    onSuccess: (data) => {
      console.log('Registration response:', data);
      setResponseData(data);
      
      // Handle different response scenarios
      if (data.existingAccount) {
        // User already has an account
        setCurrentStep('existing-account');
        toast({
          title: "Account Already Exists",
          description: "We've sent a reminder to your WhatsApp with your access details.",
          variant: "default"
        });
      } else if (data.error === 'registration_in_progress') {
        // Registration already in progress
        setCurrentStep('registration-in-progress');
        toast({
          title: "Registration In Progress",
          description: "A registration is already in progress for this email/phone.",
          variant: "destructive"
        });
      } else if (data.registrationId) {
        // New registration initiated
        setRegistrationData(data);
        setCurrentStep('otp');
        toast({
          title: "Registration Initiated",
          description: "Please check your WhatsApp and email for the OTP code to verify your account."
        });
      } else {
        // Unexpected response
        toast({
          title: "Unexpected Response",
          description: "Please try again or contact support.",
          variant: "destructive"
        });
      }
    },
    onError: (error: any) => {
      console.error('Registration error:', error);
      
      // Handle specific error cases
      if (error.status === 409) {
        setCurrentStep('registration-in-progress');
        toast({
          title: "Registration In Progress",
          description: "A registration is already in progress for this email/phone.",
          variant: "destructive"
        });
      } else if (error.status === 403) {
        toast({
          title: "Registration Not Permitted",
          description: "Please contact the conference organizers if you believe this is an error.",
          variant: "destructive"
        });
      } else {
        toast({
          title: "Registration Failed",
          description: error.message || "Please check your details and try again.",
          variant: "destructive"
        });
      }
    }
  });

  // OTP verification mutation
  const verifyOtpMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/user/verify-otp', {
        registrationId: registrationData?.registrationId,
        otpCode: otpCode.trim()
      });
      return await response.json();
    },
    onSuccess: (data) => {
      setUserDetails(data);
      setCurrentStep('success');
      toast({
        title: "Registration Complete",
        description: "Your account has been created successfully! Check your WhatsApp for access details."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Verification Failed",
        description: error.message || "Invalid OTP code. Please try again.",
        variant: "destructive"
      });
    }
  });

  const onSubmitRegistration = (data: RegistrationForm) => {
    registerMutation.mutate(data);
  };

  const onVerifyOtp = () => {
    if (!otpCode.trim()) {
      toast({
        title: "OTP Required",
        description: "Please enter the OTP code sent to your WhatsApp.",
        variant: "destructive"
      });
      return;
    }
    verifyOtpMutation.mutate();
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: "Link copied to clipboard"
    });
  };

  const resetToForm = () => {
    setCurrentStep('form');
    setOtpCode('');
    setRegistrationData(null);
    setUserDetails(null);
    setResponseData(null);
    form.reset();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Registration Form */}
        {currentStep === 'form' && (
          <Card>
            <CardHeader className="text-center pb-4">
              <CardTitle className="text-xl sm:text-2xl font-bold text-gray-900">
                Conference Registration
              </CardTitle>
              <p className="text-sm sm:text-base text-gray-600 px-2">
                Join our conference and get instant access to the AI assistant
              </p>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmitRegistration)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Doe" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Display Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John Doe" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Address</FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="john@example.com" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number</FormLabel>
                        <FormControl>
                          <Input placeholder="+1234567890" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={registerMutation.isPending}
                  >
                    {registerMutation.isPending ? 'Registering...' : 'Register'}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        )}

        {/* Existing Account Screen */}
        {currentStep === 'existing-account' && responseData && (
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                <UserCheck className="w-8 h-8 text-blue-600" />
              </div>
              <CardTitle className="text-2xl font-bold text-gray-900">
                Account Already Exists
              </CardTitle>
              <p className="text-gray-600">
                You already have an account with us!
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <CheckCircle className="h-4 w-4" />
                <AlertDescription>
                  We've sent a reminder to your WhatsApp with your access details.
                </AlertDescription>
              </Alert>
              
              <div className="text-center space-y-3">
                <p className="text-sm text-gray-600">
                  Check your WhatsApp for your access details, or contact support if you need assistance.
                </p>
                
                <Button onClick={resetToForm} variant="outline" className="w-full">
                  Register with Different Email/Phone
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Registration In Progress Screen */}
        {currentStep === 'registration-in-progress' && (
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mb-4">
                <Clock className="w-8 h-8 text-yellow-600" />
              </div>
              <CardTitle className="text-2xl font-bold text-gray-900">
                Registration In Progress
              </CardTitle>
              <p className="text-gray-600">
                A registration is already in progress for this email/phone
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Please check your WhatsApp and email for the verification code, or wait a few minutes before trying again.
                </AlertDescription>
              </Alert>
              
              <div className="text-center space-y-3">
                <p className="text-sm text-gray-600">
                  If you haven't received the verification code, you can try registering again in a few minutes.
                </p>
                
                <Button onClick={resetToForm} variant="outline" className="w-full">
                  Try Again
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* OTP Verification */}
        {currentStep === 'otp' && (
          <Card>
            <CardHeader className="text-center">
              <CardTitle className="text-2xl font-bold text-gray-900">
                Verify Your Account
              </CardTitle>
              <p className="text-gray-600">
                Enter the 6-digit code sent to your WhatsApp and email
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">OTP Code</label>
                <Input
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="123456"
                  maxLength={6}
                  className="text-center text-2xl tracking-wider"
                />
              </div>
              
              <Button 
                onClick={onVerifyOtp} 
                className="w-full"
                disabled={verifyOtpMutation.isPending || !otpCode.trim()}
              >
                {verifyOtpMutation.isPending ? 'Verifying...' : 'Verify Code'}
              </Button>

              <Button 
                variant="ghost" 
                onClick={resetToForm}
                className="w-full"
              >
                Back to Registration
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Success Screen */}
        {currentStep === 'success' && userDetails && (
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              </div>
              <CardTitle className="text-2xl font-bold text-gray-900">
                Welcome to the Conference!
              </CardTitle>
              <p className="text-gray-600">
                Your registration is complete. Here are your access details:
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Web Access */}
              <div className="p-4 bg-blue-50 rounded-lg">
                <h3 className="font-semibold text-blue-900 mb-2 flex items-center">
                  <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM4.332 8.027a6.012 6.012 0 011.912-2.706C6.512 5.73 6.974 6 7.5 6A1.5 1.5 0 019 7.5V8a2 2 0 004 0 2 2 0 011.523-1.943A5.977 5.977 0 0116 10c0 .34-.028.675-.083 1H15a2 2 0 00-2 2v2.197A5.973 5.973 0 0110 16v-2a2 2 0 00-2-2 2 2 0 01-2-2 2 2 0 00-1.668-1.973z" clipRule="evenodd" />
                  </svg>
                  Web Chat & Voice
                </h3>
                <div className="flex items-center space-x-2">
                  <Input
                    value={userDetails.webUrl}
                    readOnly
                    className="text-sm"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copyToClipboard(userDetails.webUrl)}
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M8 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" />
                      <path d="M6 3a2 2 0 00-2 2v11a2 2 0 002 2h8a2 2 0 002-2V5a2 2 0 00-2-2 3 3 0 01-3 3H9a3 3 0 01-3-3z" />
                    </svg>
                  </Button>
                </div>
              </div>

              {/* WhatsApp Access */}
              <div className="p-4 bg-green-50 rounded-lg">
                <h3 className="font-semibold text-green-900 mb-2 flex items-center">
                  <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.569-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.885 3.488"/>
                  </svg>
                  WhatsApp Chat
                </h3>
                <div className="flex items-center space-x-2">
                  <Input
                    value={userDetails.whatsappNumber}
                    readOnly
                    className="text-sm"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copyToClipboard(userDetails.whatsappNumber)}
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M8 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" />
                      <path d="M6 3a2 2 0 00-2 2v11a2 2 0 002 2h8a2 2 0 002-2V5a2 2 0 00-2-2 3 3 0 01-3 3H9a3 3 0 01-3-3z" />
                    </svg>
                  </Button>
                </div>
                <p className="text-xs text-green-700 mt-1">
                  Send a message to this number to start chatting with the AI
                </p>
              </div>

              {/* Voice Access */}
              <div className="p-4 bg-purple-50 rounded-lg">
                <h3 className="font-semibold text-purple-900 mb-2 flex items-center">
                  <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" />
                  </svg>
                  Voice Calls
                </h3>
                <div className="flex items-center space-x-2">
                  <Input
                    value={userDetails.voiceNumber}
                    readOnly
                    className="text-sm"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copyToClipboard(userDetails.voiceNumber)}
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M8 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" />
                      <path d="M6 3a2 2 0 00-2 2v11a2 2 0 002 2h8a2 2 0 002-2V5a2 2 0 00-2-2 3 3 0 01-3 3H9a3 3 0 01-3-3z" />
                    </svg>
                  </Button>
                </div>
                <p className="text-xs text-purple-700 mt-1">
                  Call this number to speak directly with the AI assistant
                </p>
              </div>

              <div className="text-center pt-4">
                <Button
                  onClick={() => window.open(userDetails.webUrl, '_blank')}
                  className="w-full"
                >
                  <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z" />
                    <path d="M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z" />
                  </svg>
                  Start Chatting Now
                </Button>
              </div>

              <div className="text-xs text-gray-500 text-center">
                Your access details have also been sent to your WhatsApp
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}