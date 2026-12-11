from pydantic import BaseModel, ConfigDict, Field


class CropCategoryCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=100)
    slug: str = Field(min_length=1, max_length=120, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    description: str | None = None


class CropCategoryRead(CropCategoryCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    is_active: bool
