from importlib.resources import files

from .binding import language_css, language_inline_css

_queries = files(__package__).joinpath("queries")
HIGHLIGHTS_QUERY_CSS: str = _queries.joinpath("css/highlights.scm").read_text(
    "utf-8"
)
HIGHLIGHTS_QUERY_INLINE_CSS: str = _queries.joinpath(
    "inline_css/highlights.scm"
).read_text("utf-8")

__all__ = [
    "HIGHLIGHTS_QUERY_CSS",
    "HIGHLIGHTS_QUERY_INLINE_CSS",
    "language_css",
    "language_inline_css",
]
