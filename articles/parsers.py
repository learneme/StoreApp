import json

from rest_framework.exceptions import ParseError
from rest_framework.parsers import DataAndFiles, MultiPartParser


class ArticleMultipartParser(MultiPartParser):
    """Accept typed JSON metadata and a cover upload in one atomic request."""

    def parse(self, stream, media_type=None, parser_context=None):
        parsed = super().parse(stream, media_type, parser_context)
        if "data" not in parsed.data:
            return parsed
        try:
            data = json.loads(parsed.data["data"])
        except (ValueError, TypeError):
            raise ParseError("Article metadata must be valid JSON.")
        if not isinstance(data, dict):
            raise ParseError("Article metadata must be an object.")
        data.update({key: value for key, value in parsed.files.items()})
        return DataAndFiles(data, {})
