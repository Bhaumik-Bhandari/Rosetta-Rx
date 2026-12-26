"""Owner: A. Defines input fields for the demo API."""
from pydantic import BaseModel, Field

class TextRequest(BaseModel):
    text: str = Field(max_length=4000)

class DuplicateRequest(BaseModel):
    nameA: str = Field(max_length=200)
    nameB: str = Field(max_length=200)
    dobA: str = Field(default="", max_length=20)
    dobB: str = Field(default="", max_length=20)
