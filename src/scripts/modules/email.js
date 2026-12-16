import { CONFIG } from '../config.js';
import { toast } from './toast.js';

// Safe in-memory storage fallback that never throws SecurityError
const memoryStore = new Map();

function safeGetStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return memoryStore.get(key) || null;
  }
}

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    memoryStore.set(key, String(value));
  }
}

function buildMailtoHref(name, email, message, intent = '') {
  const recipient = 'saketh1805@gmail.com';
  const topicPrefix = intent ? `[${intent}] ` : '';
  const subject = encodeURIComponent(`${topicPrefix}Portfolio Inquiry from ${name || 'Visitor'}`);
  const body = encodeURIComponent(
    `Hello Saketh,\n\n${message || ''}\n\n---\nTopic: ${intent || 'General Inquiry'}\nSender: ${name || 'N/A'}\nEmail: ${email || 'N/A'}\nSent via Portfolio Contact Form`
  );
  return `mailto:${recipient}?subject=${subject}&body=${body}`;
}

export async function initEmail() {
  const contactForm = document.getElementById('contact-form') || document.querySelector('form.contact-terminal-form');
  if (!contactForm) {
    console.warn('Contact form not found in DOM.');
    return;
  }

  const nameInput = contactForm.querySelector('input[name="name"]');
  const emailInput = contactForm.querySelector('input[name="email"]');
  const messageInput = contactForm.querySelector('textarea[name="message"]');
  const intentInput = contactForm.querySelector('input[name="intent"]');
  const submitBtn = contactForm.querySelector('#contact-submit-btn') || contactForm.querySelector("button[type='submit']");
  const btnLabel = submitBtn ? submitBtn.querySelector('.btn-label-text') : null;
  const formStatus = document.getElementById('contact-form-status');

  const nameFeedback = document.getElementById('name-feedback');
  const emailFeedback = document.getElementById('email-feedback');
  const messageFeedback = document.getElementById('message-feedback');

  const nameContainer = document.getElementById('name-container');
  const emailContainer = document.getElementById('email-container');
  const messageContainer = document.getElementById('message-container');

  let isSubmitting = false;

  function setFormStatus(text, state = '', mailtoHref = '') {
    if (!formStatus) return;
    formStatus.className = `contact-form-status${state ? ` is-${state}` : ''}`;
    formStatus.textContent = text;

    if (mailtoHref) {
      formStatus.appendChild(document.createTextNode(' '));
      const fallbackLink = document.createElement('a');
      fallbackLink.href = mailtoHref;
      fallbackLink.className = 'contact-mailto-fallback';
      fallbackLink.textContent = 'Send directly via email client (saketh1805@gmail.com) \u2197';
      formStatus.appendChild(fallbackLink);
    }
  }

  // Clear validation error on field input
  [
    { input: nameInput, feedback: nameFeedback, container: nameContainer },
    { input: emailInput, feedback: emailFeedback, container: emailContainer },
    { input: messageInput, feedback: messageFeedback, container: messageContainer },
  ].forEach(({ input, feedback, container }) => {
    if (!input) return;
    input.addEventListener('input', () => {
      if (feedback) feedback.textContent = '';
      if (container) container.classList.remove('has-error');
      input.removeAttribute('aria-invalid');
      if (formStatus && formStatus.classList.contains('is-error')) {
        setFormStatus('');
      }
    });
  });

  // Dynamically load EmailJS with custom in-memory storage provider to prevent SecurityError
  let emailjs = null;
  const hasEmailJsConfig = Boolean(CONFIG.EMAILJS_PUBLIC_KEY && CONFIG.EMAILJS_SERVICE_ID && CONFIG.EMAILJS_TEMPLATE_ID);

  if (hasEmailJsConfig) {
    try {
      const module = await import('@emailjs/browser');
      emailjs = module.default;

      const customStorageProvider = {
        get: (key) => Promise.resolve(safeGetStorage(key)),
        set: (key, value) => {
          safeSetStorage(key, value);
          return Promise.resolve();
        },
        remove: (key) => {
          memoryStore.delete(key);
          return Promise.resolve();
        },
      };

      emailjs.init({
        publicKey: CONFIG.EMAILJS_PUBLIC_KEY,
        storageProvider: customStorageProvider,
      });
    } catch (error) {
      console.warn('EmailJS SDK initialization notice (will use direct API / mailto fallback):', error);
    }
  }

  function checkRateLimit() {
    try {
      const lastSubmission = safeGetStorage('last_submission_time');
      if (lastSubmission) {
        const fiveMinutes = 5 * 60 * 1000;
        const timePassed = Date.now() - parseInt(lastSubmission, 10);
        if (timePassed < fiveMinutes) {
          return { limited: true, remaining: Math.ceil((fiveMinutes - timePassed) / 60000) };
        }
      }
    } catch {
      // Safe fallback
    }
    return { limited: false };
  }

  contactForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (isSubmitting) return;

    // 1. Honeypot Spam Check
    const honeypot = this.querySelector('input[name="_honey"]');
    if (honeypot && honeypot.value) {
      setFormStatus("Message sent! Thank you for reaching out — I'll respond shortly.", 'success');
      toast.success('Message Sent!', "I'll get back to you soon.");
      this.reset();
      return;
    }

    // 2. Validate Inputs
    let firstInvalidInput = null;
    const name = nameInput ? nameInput.value.trim() : '';
    const email = emailInput ? emailInput.value.trim() : '';
    const message = messageInput ? messageInput.value.trim() : '';
    const intent = intentInput ? intentInput.value.trim() : '';

    if (!name) {
      if (nameFeedback) nameFeedback.textContent = 'Please enter your full name.';
      if (nameContainer) nameContainer.classList.add('has-error');
      if (nameInput) {
        nameInput.setAttribute('aria-invalid', 'true');
        firstInvalidInput = firstInvalidInput || nameInput;
      }
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email) {
      if (emailFeedback) emailFeedback.textContent = 'Please enter your email address.';
      if (emailContainer) emailContainer.classList.add('has-error');
      if (emailInput) {
        emailInput.setAttribute('aria-invalid', 'true');
        firstInvalidInput = firstInvalidInput || emailInput;
      }
    } else if (!emailRegex.test(email)) {
      if (emailFeedback) emailFeedback.textContent = 'Please enter a valid email address.';
      if (emailContainer) emailContainer.classList.add('has-error');
      if (emailInput) {
        emailInput.setAttribute('aria-invalid', 'true');
        firstInvalidInput = firstInvalidInput || emailInput;
      }
    }

    if (!message) {
      if (messageFeedback) messageFeedback.textContent = 'Please enter your message.';
      if (messageContainer) messageContainer.classList.add('has-error');
      if (messageInput) {
        messageInput.setAttribute('aria-invalid', 'true');
        firstInvalidInput = firstInvalidInput || messageInput;
      }
    }

    if (firstInvalidInput) {
      firstInvalidInput.focus();
      setFormStatus('Please fix the highlighted required fields before sending.', 'error');
      toast.error('Required Fields Missing', 'Please fill in all required fields.');
      return;
    }

    // 3. Rate Limit Check
    const rateLimitStatus = checkRateLimit();
    if (rateLimitStatus.limited) {
      const waitMsg = `Please wait ${rateLimitStatus.remaining} minute(s) before sending another message.`;
      setFormStatus(waitMsg, 'warning', buildMailtoHref(name, email, message, intent));
      toast.warning('Rate Limit', waitMsg);
      return;
    }

    // 4. In-flight Loading State
    isSubmitting = true;
    if (submitBtn) {
      submitBtn.classList.add('is-loading');
      submitBtn.disabled = true;
      submitBtn.setAttribute('aria-busy', 'true');
    }
    const defaultLabelText = btnLabel ? btnLabel.textContent : 'Send Message';
    if (btnLabel) btnLabel.textContent = 'Sending...';
    setFormStatus('Sending your message...');

    const formattedMessage = intent ? `[Topic: ${intent}]\n\n${message}` : message;
    const templateParams = {
      name,
      from_name: name,
      user_name: name,
      email,
      from_email: email,
      user_email: email,
      reply_to: email,
      inquiry_intent: intent || 'General Inquiry',
      message: formattedMessage,
      to_name: 'Saketh Lingerker',
      time: new Date().toLocaleString(),
    };

    let sendSuccess = false;
    let errorMessage = '';
    const DISPATCH_TIMEOUT_MS = 15000;
    let shouldDeferButtonReset = false;

    try {
      // 5. Attempt Send via EmailJS (SDK or Direct API) with timeout guard
      if (hasEmailJsConfig) {
        try {
          if (emailjs && typeof emailjs.send === 'function') {
            let timeoutId = null;
            const sendPromise = emailjs.send(
              CONFIG.EMAILJS_SERVICE_ID,
              CONFIG.EMAILJS_TEMPLATE_ID,
              templateParams,
              CONFIG.EMAILJS_PUBLIC_KEY
            );
            const timeoutPromise = new Promise((_, reject) => {
              timeoutId = setTimeout(() => {
                reject(new Error('Email gateway request timed out after 15 seconds.'));
              }, DISPATCH_TIMEOUT_MS);
            });
            try {
              const res = await Promise.race([sendPromise, timeoutPromise]);
              if (res && (res.status === 200 || res.text === 'OK')) {
                sendSuccess = true;
              } else {
                errorMessage = res?.text || 'Unexpected gateway response.';
              }
            } finally {
              if (timeoutId) clearTimeout(timeoutId);
            }
          } else {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), DISPATCH_TIMEOUT_MS);
            try {
              const apiRes = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({
                  service_id: CONFIG.EMAILJS_SERVICE_ID,
                  template_id: CONFIG.EMAILJS_TEMPLATE_ID,
                  user_id: CONFIG.EMAILJS_PUBLIC_KEY,
                  template_params: templateParams,
                }),
              });
              if (apiRes.ok) {
                sendSuccess = true;
              } else {
                const errText = await apiRes.text();
                errorMessage = errText || `HTTP ${apiRes.status}`;
              }
            } finally {
              clearTimeout(timeoutId);
            }
          }
        } catch (err) {
          console.error('EmailJS dispatch error:', err);
          errorMessage =
            err?.name === 'AbortError'
              ? 'Email gateway request timed out after 15 seconds.'
              : err?.text || err?.message || String(err);
        }
      } else {
        errorMessage = 'EmailJS gateway not configured in this environment.';
      }

      // 6. Handle Outcome
      if (sendSuccess) {
        contactForm.reset();
        if (intentInput) intentInput.value = '';
        contactForm.querySelectorAll('.intent-pill').forEach((pill) => {
          pill.classList.remove('is-active');
          pill.setAttribute('aria-pressed', 'false');
        });

        safeSetStorage('last_submission_time', Date.now().toString());
        setFormStatus("Message delivered! Thank you for reaching out — I'll respond within 24 hours.", 'success');
        toast.success('Message Sent!', "Thank you for reaching out! I'll get back to you soon.");

        if (submitBtn) {
          submitBtn.classList.remove('is-loading');
          submitBtn.removeAttribute('aria-busy');
        }
        if (btnLabel) btnLabel.textContent = 'Message Sent!';
        shouldDeferButtonReset = true;

        setTimeout(() => {
          if (btnLabel) btnLabel.textContent = defaultLabelText;
          if (submitBtn) submitBtn.disabled = false;
          isSubmitting = false;
        }, 3500);
      } else {
        const mailtoHref = buildMailtoHref(name, email, message, intent);
        const isGmailTokenIssue =
          errorMessage.includes('Invalid grant') || errorMessage.includes('reconnect your Gmail');
        const isTimeout = errorMessage.includes('timed out');

        const fallbackMessage = isGmailTokenIssue
          ? 'Email gateway requires re-authorization.'
          : isTimeout
          ? 'Email gateway timed out.'
          : 'Email gateway was unavailable or blocked by browser privacy shields.';

        setFormStatus(fallbackMessage, 'warning', mailtoHref);
        toast.warning(
          'Direct Email Fallback Ready',
          'Gateway unavailable or blocked — click the direct email link below the form.'
        );
      }
    } finally {
      if (!shouldDeferButtonReset) {
        isSubmitting = false;
        if (submitBtn) {
          submitBtn.classList.remove('is-loading');
          submitBtn.disabled = false;
          submitBtn.removeAttribute('aria-busy');
        }
        if (btnLabel) btnLabel.textContent = defaultLabelText;
      }
    }
  });
}
