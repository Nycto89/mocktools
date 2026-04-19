from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.forms import AuthenticationForm, PasswordResetForm, SetPasswordForm
from django.contrib.auth.tokens import default_token_generator
from django.contrib.auth import get_user_model
from django.shortcuts import render, redirect
from django.contrib import messages
from django.utils.http import urlsafe_base64_decode
from django.utils.encoding import force_str
from core.utils import log_action

User = get_user_model()


def login_view(request):
    if request.user.is_authenticated:
        return redirect("dashboard:index")

    form = AuthenticationForm(request, data=request.POST or None)
    if request.method == "POST":
        if form.is_valid():
            user = form.get_user()
            login(request, user)
            log_action(request, "login", detail=f"User {user.username} logged in")
            return redirect("dashboard:index")
        else:
            log_action(
                request,
                "login_failed",
                detail=request.POST.get("username", ""),
            )
            messages.error(request, "Invalid username or password.")

    return render(request, "accounts/login.html", {"form": form})


def logout_view(request):
    if request.user.is_authenticated:
        log_action(request, "logout", detail=f"User {request.user.username} logged out")
    logout(request)
    return redirect("accounts:login")


def forgot_password_view(request):
    form = PasswordResetForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        form.save(
            request=request,
            use_https=request.is_secure(),
            email_template_name="accounts/password_reset_email.html",
            subject_template_name="accounts/password_reset_subject.txt",
        )
        log_action(request, "password_reset", detail="Password reset requested")
        messages.success(request, "If that email is registered, a reset link has been sent.")
        return redirect("accounts:forgot_password")

    return render(request, "accounts/forgot_password.html", {"form": form})


def password_reset_confirm_view(request, uidb64, token):
    try:
        uid = force_str(urlsafe_base64_decode(uidb64))
        user = User.objects.get(pk=uid)
    except (TypeError, ValueError, OverflowError, User.DoesNotExist):
        user = None

    valid = user is not None and default_token_generator.check_token(user, token)

    form = SetPasswordForm(user, request.POST or None) if valid else None

    if request.method == "POST" and valid and form.is_valid():
        form.save()
        messages.success(request, "Password updated. You can now log in.")
        return redirect("accounts:login")

    return render(
        request,
        "accounts/password_reset_confirm.html",
        {"form": form, "valid_link": valid},
    )
