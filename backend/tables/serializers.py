from rest_framework import serializers

from .models import Floor, Table


class FloorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Floor
        fields = ["id", "name"]


class TableSerializer(serializers.ModelSerializer):
    occupied = serializers.BooleanField(read_only=True)

    class Meta:
        model = Table
        fields = ["id", "floor", "number", "seats", "occupied"]