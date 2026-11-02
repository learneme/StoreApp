from sqlalchemy.orm import Mapped, mapped_column, relationship

from moderls import db

class Blocks(db.Model):
    __tablename__ = "blocks"

    block_id: Mapped[int] = mapped_column(primary_key=True)
    block_name: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)

    
    subblocks: Mapped[list["SubBlocks"]] = relationship("SubBlocks", back_populates="parent")