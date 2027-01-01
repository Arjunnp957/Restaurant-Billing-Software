from django.shortcuts import render
from rest_framework.response import Response
from rest_framework.views import APIView

class MeView(APIView):
    def get(self, request):
        return Response({"username": request.user.username, "role": request.user.role})