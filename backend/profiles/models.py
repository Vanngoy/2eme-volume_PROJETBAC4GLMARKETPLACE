from django.conf import settings
from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _


class Profile(models.Model):
    """Profil étendu lié 1–1 à l’utilisateur."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
        verbose_name=_("utilisateur"),
    )
    avatar = models.ImageField(
        upload_to="avatars/",
        blank=True,
        null=True,
        verbose_name=_("avatar"),
    )
    prestataire_type = models.CharField(
        max_length=20,
        blank=True,
        choices=(
            ("particulier", _("Particulier")),
            ("entreprise", _("Entreprise")),
        ),
        verbose_name=_("type prestataire"),
    )
    # Champs particulier
    first_name = models.CharField(max_length=120, blank=True, verbose_name=_("nom"))
    last_name = models.CharField(max_length=120, blank=True, verbose_name=_("postnom"))
    middle_name = models.CharField(max_length=120, blank=True, verbose_name=_("prénom"))
    birth_date = models.DateField(blank=True, null=True, verbose_name=_("date de naissance"))
    personal_address = models.CharField(max_length=255, blank=True, verbose_name=_("adresse"))
    identity_document = models.FileField(
        upload_to="prestataires/identities/",
        blank=True,
        null=True,
        verbose_name=_("carte d'identité"),
    )
    is_phone_verified = models.BooleanField(default=False, verbose_name=_("téléphone vérifié"))
    # Champs entreprise
    company_name = models.CharField(max_length=255, blank=True, verbose_name=_("nom entreprise"))
    company_sector = models.CharField(max_length=255, blank=True, verbose_name=_("secteur activité"))
    company_address = models.CharField(max_length=255, blank=True, verbose_name=_("adresse entreprise"))
    company_email_verified = models.BooleanField(
        default=False,
        verbose_name=_("email entreprise vérifié"),
    )
    phone = models.CharField(max_length=32, blank=True, verbose_name=_("téléphone"))
    location = models.CharField(max_length=255, blank=True, verbose_name=_("localisation"))
    bio = models.TextField(blank=True, verbose_name=_("bio"))
    is_blocked = models.BooleanField(
        default=False,
        verbose_name=_("compte bloqué"),
        help_text=_("Si vrai, l’utilisateur ne peut plus accéder à l’API."),
    )
    is_verified = models.BooleanField(
        default=False,
        verbose_name=_("prestataire vérifié"),
        help_text=_(
            "Pour un prestataire : doit être validé par un admin avant accès complet."
        ),
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _("profil")
        verbose_name_plural = _("profils")

    def __str__(self) -> str:
        return f"Profil ({self.user.email})"


class PrestataireDocument(models.Model):
    profile = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name="company_documents",
        verbose_name=_("profil"),
    )
    file = models.FileField(upload_to="prestataires/company-documents/", verbose_name=_("document"))
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = _("document prestataire")
        verbose_name_plural = _("documents prestataire")


class PhoneOTP(models.Model):
    profile = models.OneToOneField(
        Profile,
        on_delete=models.CASCADE,
        related_name="phone_otp",
        verbose_name=_("profil"),
    )
    code = models.CharField(max_length=6, verbose_name=_("code OTP"))
    expires_at = models.DateTimeField(verbose_name=_("expire le"))
    attempts = models.PositiveIntegerField(default=0, verbose_name=_("tentatives"))
    is_used = models.BooleanField(default=False, verbose_name=_("consommé"))
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _("OTP téléphone")
        verbose_name_plural = _("OTP téléphone")

    def is_expired(self) -> bool:
        return timezone.now() >= self.expires_at
