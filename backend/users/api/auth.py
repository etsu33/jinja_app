from rest_framework_simplejwt.views import TokenObtainPairView
from users.throttles import SequentialLoginThrottle


class AuthTokenObtainPairView(TokenObtainPairView):
    throttle_classes = [SequentialLoginThrottle]
