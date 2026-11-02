from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Integer
from moderls import db

class SubBlocks(db.Model):
    __tablename__ = "subBlocks"

    sub_block_id: Mapped[int] = mapped_column(primary_key=True)
    sub_block_name: Mapped[str] = mapped_column(String(50), nullable=False)
   
   # block relqtion
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("blocks.id"))
    parent: Mapped["Blocks"] = relationship("Blocks", back_populates="subblocks")

    # relationship with items
    items: Mapped[list["Items"]] = relationship("Items", back_populates="sub_block")