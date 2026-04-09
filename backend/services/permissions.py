from rest_framework.permissions import BasePermission, SAFE_METHODS

from roles.constants import ADMIN, CLIENT, PRESTATAIRE


def user_has_role(user, slug: str) -> bool:
    if not user or not user.is_authenticated:
        return False
    return user.roles.filter(slug=slug).exists()


def is_verified_prestataire(user) -> bool:
    return (
        user
        and user.is_authenticated
        and user_has_role(user, PRESTATAIRE)
        and getattr(user.profile, "is_verified", False)
    )


def is_client(user) -> bool:
    return user and user.is_authenticated and user_has_role(user, CLIENT)


def is_admin_user(user) -> bool:
    return bool(
        user
        and user.is_authenticated
        and (getattr(user, "is_superuser", False) or user_has_role(user, ADMIN)),
    )


class IsAdminRole(BasePermission):
    message = "Réservé aux administrateurs."

    def has_permission(self, request, view):
        return is_admin_user(request.user)


class AllowReadOnlyOrVerifiedPrestataireOwner(BasePermission):
    """
    Lecture (liste/détail) : selon la vue (services actifs ou propriétaire).
    Écriture : prestataire vérifié, propriétaire du service.
    """

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            if obj.is_active:
                return True
            return obj.user_id == request.user.id
        return is_verified_prestataire(request.user) and obj.user_id == request.user.id


class IsVerifiedPrestataire(BasePermission):
    message = "Seul un prestataire vérifié peut effectuer cette action."

    def has_permission(self, request, view):
        return is_verified_prestataire(request.user)


class IsClient(BasePermission):
    message = "Seul un client peut effectuer cette action."

    def has_permission(self, request, view):
        return is_client(request.user)
